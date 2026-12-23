//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_governed_publish_dto.g.dart';

/// LmsGovernedPublishDto
///
/// Properties:
/// * [schoolId]
/// * [intentId]
/// * [effectiveUntil]
@BuiltValue()
abstract class LmsGovernedPublishDto
    implements Built<LmsGovernedPublishDto, LmsGovernedPublishDtoBuilder> {
  @BuiltValueField(wireName: r'schoolId')
  String get schoolId;

  @BuiltValueField(wireName: r'intentId')
  String get intentId;

  @BuiltValueField(wireName: r'effectiveUntil')
  DateTime? get effectiveUntil;

  LmsGovernedPublishDto._();

  factory LmsGovernedPublishDto(
      [void updates(LmsGovernedPublishDtoBuilder b)]) = _$LmsGovernedPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsGovernedPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsGovernedPublishDto> get serializer =>
      _$LmsGovernedPublishDtoSerializer();
}

class _$LmsGovernedPublishDtoSerializer
    implements PrimitiveSerializer<LmsGovernedPublishDto> {
  @override
  final Iterable<Type> types = const [
    LmsGovernedPublishDto,
    _$LmsGovernedPublishDto
  ];

  @override
  final String wireName = r'LmsGovernedPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsGovernedPublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'schoolId';
    yield serializers.serialize(
      object.schoolId,
      specifiedType: const FullType(String),
    );
    yield r'intentId';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.effectiveUntil != null) {
      yield r'effectiveUntil';
      yield serializers.serialize(
        object.effectiveUntil,
        specifiedType: const FullType(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsGovernedPublishDto object, {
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
    required LmsGovernedPublishDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'schoolId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.schoolId = valueDes;
          break;
        case r'intentId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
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
  LmsGovernedPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsGovernedPublishDtoBuilder();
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
