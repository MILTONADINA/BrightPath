//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'capability_grantee_dto.g.dart';

/// CapabilityGranteeDto
///
/// Properties:
/// * [id]
/// * [displayName]
@BuiltValue()
abstract class CapabilityGranteeDto
    implements Built<CapabilityGranteeDto, CapabilityGranteeDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'display_name')
  String? get displayName;

  CapabilityGranteeDto._();

  factory CapabilityGranteeDto([void updates(CapabilityGranteeDtoBuilder b)]) =
      _$CapabilityGranteeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CapabilityGranteeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CapabilityGranteeDto> get serializer =>
      _$CapabilityGranteeDtoSerializer();
}

class _$CapabilityGranteeDtoSerializer
    implements PrimitiveSerializer<CapabilityGranteeDto> {
  @override
  final Iterable<Type> types = const [
    CapabilityGranteeDto,
    _$CapabilityGranteeDto
  ];

  @override
  final String wireName = r'CapabilityGranteeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CapabilityGranteeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'display_name';
    yield object.displayName == null
        ? null
        : serializers.serialize(
            object.displayName,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    CapabilityGranteeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CapabilityGranteeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'display_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.displayName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CapabilityGranteeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CapabilityGranteeDtoBuilder();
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
