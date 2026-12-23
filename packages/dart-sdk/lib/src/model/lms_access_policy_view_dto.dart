//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_access_policy_view_dto.g.dart';

/// LmsAccessPolicyViewDto
///
/// Properties:
/// * [id]
/// * [version]
/// * [family]
/// * [values]
/// * [effectiveFrom]
/// * [effectiveUntil]
@BuiltValue()
abstract class LmsAccessPolicyViewDto
    implements Built<LmsAccessPolicyViewDto, LmsAccessPolicyViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'family')
  String get family;

  @BuiltValueField(wireName: r'values')
  JsonObject get values;

  @BuiltValueField(wireName: r'effectiveFrom')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effectiveUntil')
  DateTime get effectiveUntil;

  LmsAccessPolicyViewDto._();

  factory LmsAccessPolicyViewDto(
          [void updates(LmsAccessPolicyViewDtoBuilder b)]) =
      _$LmsAccessPolicyViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAccessPolicyViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAccessPolicyViewDto> get serializer =>
      _$LmsAccessPolicyViewDtoSerializer();
}

class _$LmsAccessPolicyViewDtoSerializer
    implements PrimitiveSerializer<LmsAccessPolicyViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsAccessPolicyViewDto,
    _$LmsAccessPolicyViewDto
  ];

  @override
  final String wireName = r'LmsAccessPolicyViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAccessPolicyViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(String),
    );
    yield r'values';
    yield serializers.serialize(
      object.values,
      specifiedType: const FullType(JsonObject),
    );
    yield r'effectiveFrom';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effectiveUntil';
    yield serializers.serialize(
      object.effectiveUntil,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAccessPolicyViewDto object, {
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
    required LmsAccessPolicyViewDtoBuilder result,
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
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'family':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.family = valueDes;
          break;
        case r'values':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(JsonObject),
          ) as JsonObject;
          result.values = valueDes;
          break;
        case r'effectiveFrom':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effectiveUntil':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveUntil = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAccessPolicyViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAccessPolicyViewDtoBuilder();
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
