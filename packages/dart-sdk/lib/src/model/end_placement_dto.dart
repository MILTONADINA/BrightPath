//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'end_placement_dto.g.dart';

/// EndPlacementDto
///
/// Properties:
/// * [endDate] - Placement end date (ISO 8601 date)
@BuiltValue()
abstract class EndPlacementDto
    implements Built<EndPlacementDto, EndPlacementDtoBuilder> {
  /// Placement end date (ISO 8601 date)
  @BuiltValueField(wireName: r'end_date')
  String get endDate;

  EndPlacementDto._();

  factory EndPlacementDto([void updates(EndPlacementDtoBuilder b)]) =
      _$EndPlacementDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EndPlacementDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EndPlacementDto> get serializer =>
      _$EndPlacementDtoSerializer();
}

class _$EndPlacementDtoSerializer
    implements PrimitiveSerializer<EndPlacementDto> {
  @override
  final Iterable<Type> types = const [EndPlacementDto, _$EndPlacementDto];

  @override
  final String wireName = r'EndPlacementDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EndPlacementDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'end_date';
    yield serializers.serialize(
      object.endDate,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EndPlacementDto object, {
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
    required EndPlacementDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'end_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EndPlacementDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EndPlacementDtoBuilder();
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
