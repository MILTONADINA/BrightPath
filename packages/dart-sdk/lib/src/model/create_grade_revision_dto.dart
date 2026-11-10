//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_grade_revision_dto.g.dart';

/// CreateGradeRevisionDto
///
/// Properties:
/// * [action] - CORRECT appends a reasoned new value; WITHDRAW removes the published grade from the current view
/// * [clientKey] - Client idempotency key. A retry with the same key returns the same revision.
/// * [baseVersion] - The grade updated_at the requester last read. When sent, a changed grade is refused with 409 GRADE.STALE_BASE_VERSION and no revision is recorded; when omitted, no version check is made.
/// * [reason] - Mandatory reason for the correction or withdrawal
/// * [marksObtained] - Corrected marks (CORRECT only)
/// * [letterGrade] - Corrected letter grade (CORRECT only)
/// * [remarks] - Corrected remarks (CORRECT only)
@BuiltValue()
abstract class CreateGradeRevisionDto
    implements Built<CreateGradeRevisionDto, CreateGradeRevisionDtoBuilder> {
  /// CORRECT appends a reasoned new value; WITHDRAW removes the published grade from the current view
  @BuiltValueField(wireName: r'action')
  CreateGradeRevisionDtoActionEnum get action;
  // enum actionEnum {  CORRECT,  WITHDRAW,  };

  /// Client idempotency key. A retry with the same key returns the same revision.
  @BuiltValueField(wireName: r'client_key')
  String get clientKey;

  /// The grade updated_at the requester last read. When sent, a changed grade is refused with 409 GRADE.STALE_BASE_VERSION and no revision is recorded; when omitted, no version check is made.
  @BuiltValueField(wireName: r'base_version')
  DateTime? get baseVersion;

  /// Mandatory reason for the correction or withdrawal
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Corrected marks (CORRECT only)
  @BuiltValueField(wireName: r'marks_obtained')
  num? get marksObtained;

  /// Corrected letter grade (CORRECT only)
  @BuiltValueField(wireName: r'letter_grade')
  String? get letterGrade;

  /// Corrected remarks (CORRECT only)
  @BuiltValueField(wireName: r'remarks')
  String? get remarks;

  CreateGradeRevisionDto._();

  factory CreateGradeRevisionDto([
    void updates(CreateGradeRevisionDtoBuilder b),
  ]) = _$CreateGradeRevisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateGradeRevisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateGradeRevisionDto> get serializer =>
      _$CreateGradeRevisionDtoSerializer();
}

class _$CreateGradeRevisionDtoSerializer
    implements PrimitiveSerializer<CreateGradeRevisionDto> {
  @override
  final Iterable<Type> types = const [
    CreateGradeRevisionDto,
    _$CreateGradeRevisionDto,
  ];

  @override
  final String wireName = r'CreateGradeRevisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateGradeRevisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(CreateGradeRevisionDtoActionEnum),
    );
    yield r'client_key';
    yield serializers.serialize(
      object.clientKey,
      specifiedType: const FullType(String),
    );
    if (object.baseVersion != null) {
      yield r'base_version';
      yield serializers.serialize(
        object.baseVersion,
        specifiedType: const FullType(DateTime),
      );
    }
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.marksObtained != null) {
      yield r'marks_obtained';
      yield serializers.serialize(
        object.marksObtained,
        specifiedType: const FullType(num),
      );
    }
    if (object.letterGrade != null) {
      yield r'letter_grade';
      yield serializers.serialize(
        object.letterGrade,
        specifiedType: const FullType(String),
      );
    }
    if (object.remarks != null) {
      yield r'remarks';
      yield serializers.serialize(
        object.remarks,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateGradeRevisionDto object, {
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
    required CreateGradeRevisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CreateGradeRevisionDtoActionEnum),
          ) as CreateGradeRevisionDtoActionEnum;
          result.action = valueDes;
          break;
        case r'client_key':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.clientKey = valueDes;
          break;
        case r'base_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.baseVersion = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'marks_obtained':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.marksObtained = valueDes;
          break;
        case r'letter_grade':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.letterGrade = valueDes;
          break;
        case r'remarks':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.remarks = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateGradeRevisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateGradeRevisionDtoBuilder();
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

class CreateGradeRevisionDtoActionEnum extends EnumClass {
  /// CORRECT appends a reasoned new value; WITHDRAW removes the published grade from the current view
  @BuiltValueEnumConst(wireName: r'CORRECT')
  static const CreateGradeRevisionDtoActionEnum CORRECT =
      _$createGradeRevisionDtoActionEnum_CORRECT;

  /// CORRECT appends a reasoned new value; WITHDRAW removes the published grade from the current view
  @BuiltValueEnumConst(wireName: r'WITHDRAW')
  static const CreateGradeRevisionDtoActionEnum WITHDRAW =
      _$createGradeRevisionDtoActionEnum_WITHDRAW;

  static Serializer<CreateGradeRevisionDtoActionEnum> get serializer =>
      _$createGradeRevisionDtoActionEnumSerializer;

  const CreateGradeRevisionDtoActionEnum._(String name) : super(name);

  static BuiltSet<CreateGradeRevisionDtoActionEnum> get values =>
      _$createGradeRevisionDtoActionEnumValues;
  static CreateGradeRevisionDtoActionEnum valueOf(String name) =>
      _$createGradeRevisionDtoActionEnumValueOf(name);
}
