//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_own_attempt_record_dto.g.dart';

/// LmsQuizOwnAttemptRecordDto
///
/// Properties:
/// * [id]
/// * [quizId]
/// * [quizVersionId]
/// * [attemptNo]
/// * [status]
/// * [rowVersion]
/// * [startedAt]
/// * [deadlineAt]
@BuiltValue()
abstract class LmsQuizOwnAttemptRecordDto
    implements
        Built<LmsQuizOwnAttemptRecordDto, LmsQuizOwnAttemptRecordDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'quiz_id')
  String get quizId;

  @BuiltValueField(wireName: r'quiz_version_id')
  String get quizVersionId;

  @BuiltValueField(wireName: r'attempt_no')
  num get attemptNo;

  @BuiltValueField(wireName: r'status')
  LmsQuizOwnAttemptRecordDtoStatusEnum get status;
  // enum statusEnum {  AUTHORIZED,  IN_PROGRESS,  SUBMITTED,  AUTO_SUBMITTED,  EXPIRED,  ABANDONED,  CONFLICTED,  INVALIDATED,  };

  @BuiltValueField(wireName: r'row_version')
  num get rowVersion;

  @BuiltValueField(wireName: r'started_at')
  DateTime get startedAt;

  @BuiltValueField(wireName: r'deadline_at')
  DateTime get deadlineAt;

  LmsQuizOwnAttemptRecordDto._();

  factory LmsQuizOwnAttemptRecordDto([
    void updates(LmsQuizOwnAttemptRecordDtoBuilder b),
  ]) = _$LmsQuizOwnAttemptRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizOwnAttemptRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizOwnAttemptRecordDto> get serializer =>
      _$LmsQuizOwnAttemptRecordDtoSerializer();
}

class _$LmsQuizOwnAttemptRecordDtoSerializer
    implements PrimitiveSerializer<LmsQuizOwnAttemptRecordDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizOwnAttemptRecordDto,
    _$LmsQuizOwnAttemptRecordDto,
  ];

  @override
  final String wireName = r'LmsQuizOwnAttemptRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizOwnAttemptRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'quiz_id';
    yield serializers.serialize(
      object.quizId,
      specifiedType: const FullType(String),
    );
    yield r'quiz_version_id';
    yield serializers.serialize(
      object.quizVersionId,
      specifiedType: const FullType(String),
    );
    yield r'attempt_no';
    yield serializers.serialize(
      object.attemptNo,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(LmsQuizOwnAttemptRecordDtoStatusEnum),
    );
    yield r'row_version';
    yield serializers.serialize(
      object.rowVersion,
      specifiedType: const FullType(num),
    );
    yield r'started_at';
    yield serializers.serialize(
      object.startedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'deadline_at';
    yield serializers.serialize(
      object.deadlineAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizOwnAttemptRecordDto object, {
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
    required LmsQuizOwnAttemptRecordDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'quiz_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.quizId = valueDes;
          break;
        case r'quiz_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.quizVersionId = valueDes;
          break;
        case r'attempt_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.attemptNo = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsQuizOwnAttemptRecordDtoStatusEnum,
                    ),
                  )
                  as LmsQuizOwnAttemptRecordDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'row_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.rowVersion = valueDes;
          break;
        case r'started_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.startedAt = valueDes;
          break;
        case r'deadline_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.deadlineAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizOwnAttemptRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizOwnAttemptRecordDtoBuilder();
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

class LmsQuizOwnAttemptRecordDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'AUTHORIZED')
  static const LmsQuizOwnAttemptRecordDtoStatusEnum AUTHORIZED =
      _$lmsQuizOwnAttemptRecordDtoStatusEnum_AUTHORIZED;
  @BuiltValueEnumConst(wireName: r'IN_PROGRESS')
  static const LmsQuizOwnAttemptRecordDtoStatusEnum IN_PROGRESS =
      _$lmsQuizOwnAttemptRecordDtoStatusEnum_IN_PROGRESS;
  @BuiltValueEnumConst(wireName: r'SUBMITTED')
  static const LmsQuizOwnAttemptRecordDtoStatusEnum SUBMITTED =
      _$lmsQuizOwnAttemptRecordDtoStatusEnum_SUBMITTED;
  @BuiltValueEnumConst(wireName: r'AUTO_SUBMITTED')
  static const LmsQuizOwnAttemptRecordDtoStatusEnum AUTO_SUBMITTED =
      _$lmsQuizOwnAttemptRecordDtoStatusEnum_AUTO_SUBMITTED;
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const LmsQuizOwnAttemptRecordDtoStatusEnum EXPIRED =
      _$lmsQuizOwnAttemptRecordDtoStatusEnum_EXPIRED;
  @BuiltValueEnumConst(wireName: r'ABANDONED')
  static const LmsQuizOwnAttemptRecordDtoStatusEnum ABANDONED =
      _$lmsQuizOwnAttemptRecordDtoStatusEnum_ABANDONED;
  @BuiltValueEnumConst(wireName: r'CONFLICTED')
  static const LmsQuizOwnAttemptRecordDtoStatusEnum CONFLICTED =
      _$lmsQuizOwnAttemptRecordDtoStatusEnum_CONFLICTED;
  @BuiltValueEnumConst(wireName: r'INVALIDATED')
  static const LmsQuizOwnAttemptRecordDtoStatusEnum INVALIDATED =
      _$lmsQuizOwnAttemptRecordDtoStatusEnum_INVALIDATED;

  static Serializer<LmsQuizOwnAttemptRecordDtoStatusEnum> get serializer =>
      _$lmsQuizOwnAttemptRecordDtoStatusEnumSerializer;

  const LmsQuizOwnAttemptRecordDtoStatusEnum._(String name) : super(name);

  static BuiltSet<LmsQuizOwnAttemptRecordDtoStatusEnum> get values =>
      _$lmsQuizOwnAttemptRecordDtoStatusEnumValues;
  static LmsQuizOwnAttemptRecordDtoStatusEnum valueOf(String name) =>
      _$lmsQuizOwnAttemptRecordDtoStatusEnumValueOf(name);
}
