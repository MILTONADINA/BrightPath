//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_quiz_version_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_reorder_result_dto.g.dart';

/// LmsQuizReorderResultDto
///
/// Properties:
/// * [status]
/// * [version]
@BuiltValue()
abstract class LmsQuizReorderResultDto
    implements Built<LmsQuizReorderResultDto, LmsQuizReorderResultDtoBuilder> {
  @BuiltValueField(wireName: r'status')
  LmsQuizReorderResultDtoStatusEnum get status;
  // enum statusEnum {  DRAFT,  PUBLISHED,  ARCHIVED,  };

  @BuiltValueField(wireName: r'version')
  LmsQuizVersionViewDto? get version;

  LmsQuizReorderResultDto._();

  factory LmsQuizReorderResultDto([
    void updates(LmsQuizReorderResultDtoBuilder b),
  ]) = _$LmsQuizReorderResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizReorderResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizReorderResultDto> get serializer =>
      _$LmsQuizReorderResultDtoSerializer();
}

class _$LmsQuizReorderResultDtoSerializer
    implements PrimitiveSerializer<LmsQuizReorderResultDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizReorderResultDto,
    _$LmsQuizReorderResultDto,
  ];

  @override
  final String wireName = r'LmsQuizReorderResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizReorderResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(LmsQuizReorderResultDtoStatusEnum),
    );
    yield r'version';
    yield object.version == null
        ? null
        : serializers.serialize(
            object.version,
            specifiedType: const FullType.nullable(LmsQuizVersionViewDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizReorderResultDto object, {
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
    required LmsQuizReorderResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsQuizReorderResultDtoStatusEnum,
                    ),
                  )
                  as LmsQuizReorderResultDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      LmsQuizVersionViewDto,
                    ),
                  )
                  as LmsQuizVersionViewDto?;
          if (valueDes == null) continue;
          result.version.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizReorderResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizReorderResultDtoBuilder();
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

class LmsQuizReorderResultDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DRAFT')
  static const LmsQuizReorderResultDtoStatusEnum DRAFT =
      _$lmsQuizReorderResultDtoStatusEnum_DRAFT;
  @BuiltValueEnumConst(wireName: r'PUBLISHED')
  static const LmsQuizReorderResultDtoStatusEnum PUBLISHED =
      _$lmsQuizReorderResultDtoStatusEnum_PUBLISHED;
  @BuiltValueEnumConst(wireName: r'ARCHIVED')
  static const LmsQuizReorderResultDtoStatusEnum ARCHIVED =
      _$lmsQuizReorderResultDtoStatusEnum_ARCHIVED;

  static Serializer<LmsQuizReorderResultDtoStatusEnum> get serializer =>
      _$lmsQuizReorderResultDtoStatusEnumSerializer;

  const LmsQuizReorderResultDtoStatusEnum._(String name) : super(name);

  static BuiltSet<LmsQuizReorderResultDtoStatusEnum> get values =>
      _$lmsQuizReorderResultDtoStatusEnumValues;
  static LmsQuizReorderResultDtoStatusEnum valueOf(String name) =>
      _$lmsQuizReorderResultDtoStatusEnumValueOf(name);
}
