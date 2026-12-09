//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'incident_location_dto.g.dart';

/// IncidentLocationDto
///
/// Properties:
/// * [present]
/// * [label] - Coarse stop label only
@BuiltValue()
abstract class IncidentLocationDto
    implements Built<IncidentLocationDto, IncidentLocationDtoBuilder> {
  @BuiltValueField(wireName: r'present')
  bool get present;

  /// Coarse stop label only
  @BuiltValueField(wireName: r'label')
  String? get label;

  IncidentLocationDto._();

  factory IncidentLocationDto([void updates(IncidentLocationDtoBuilder b)]) =
      _$IncidentLocationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IncidentLocationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IncidentLocationDto> get serializer =>
      _$IncidentLocationDtoSerializer();
}

class _$IncidentLocationDtoSerializer
    implements PrimitiveSerializer<IncidentLocationDto> {
  @override
  final Iterable<Type> types = const [
    IncidentLocationDto,
    _$IncidentLocationDto,
  ];

  @override
  final String wireName = r'IncidentLocationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IncidentLocationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'present';
    yield serializers.serialize(
      object.present,
      specifiedType: const FullType(bool),
    );
    yield r'label';
    yield object.label == null
        ? null
        : serializers.serialize(
            object.label,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    IncidentLocationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required IncidentLocationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'present':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.present = valueDes;
          break;
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.label = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IncidentLocationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IncidentLocationDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
