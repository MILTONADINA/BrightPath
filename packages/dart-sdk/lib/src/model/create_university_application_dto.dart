//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_university_application_dto.g.dart';

/// CreateUniversityApplicationDto
///
/// Properties:
/// * [id] - Client-generated replay identifier
/// * [studentId] - Student identifier
/// * [universityName] - Name of the university
/// * [country] - Country the university is in
/// * [programApplied] - Program/course applied for (persisted to program_applied). Preferred field.
/// * [course] - Course applied for (legacy alias of program_applied)
/// * [status] - Application status
/// * [applicationDate] - Application date in ISO 8601 format
@BuiltValue()
abstract class CreateUniversityApplicationDto
    implements
        Built<
          CreateUniversityApplicationDto,
          CreateUniversityApplicationDtoBuilder
        > {
  /// Client-generated replay identifier
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Student identifier
  @BuiltValueField(wireName: r'student_id')
  String? get studentId;

  /// Name of the university
  @BuiltValueField(wireName: r'university_name')
  String get universityName;

  /// Country the university is in
  @BuiltValueField(wireName: r'country')
  String? get country;

  /// Program/course applied for (persisted to program_applied). Preferred field.
  @BuiltValueField(wireName: r'program_applied')
  String? get programApplied;

  /// Course applied for (legacy alias of program_applied)
  @BuiltValueField(wireName: r'course')
  String? get course;

  /// Application status
  @BuiltValueField(wireName: r'status')
  CreateUniversityApplicationDtoStatusEnum? get status;
  // enum statusEnum {  pending,  drafting,  submitted,  under_review,  accepted,  waitlisted,  rejected,  enrolled,  };

  /// Application date in ISO 8601 format
  @BuiltValueField(wireName: r'application_date')
  String? get applicationDate;

  CreateUniversityApplicationDto._();

  factory CreateUniversityApplicationDto([
    void updates(CreateUniversityApplicationDtoBuilder b),
  ]) = _$CreateUniversityApplicationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateUniversityApplicationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateUniversityApplicationDto> get serializer =>
      _$CreateUniversityApplicationDtoSerializer();
}

class _$CreateUniversityApplicationDtoSerializer
    implements PrimitiveSerializer<CreateUniversityApplicationDto> {
  @override
  final Iterable<Type> types = const [
    CreateUniversityApplicationDto,
    _$CreateUniversityApplicationDto,
  ];

  @override
  final String wireName = r'CreateUniversityApplicationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateUniversityApplicationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    if (object.studentId != null) {
      yield r'student_id';
      yield serializers.serialize(
        object.studentId,
        specifiedType: const FullType(String),
      );
    }
    yield r'university_name';
    yield serializers.serialize(
      object.universityName,
      specifiedType: const FullType(String),
    );
    if (object.country != null) {
      yield r'country';
      yield serializers.serialize(
        object.country,
        specifiedType: const FullType(String),
      );
    }
    if (object.programApplied != null) {
      yield r'program_applied';
      yield serializers.serialize(
        object.programApplied,
        specifiedType: const FullType(String),
      );
    }
    if (object.course != null) {
      yield r'course';
      yield serializers.serialize(
        object.course,
        specifiedType: const FullType(String),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(CreateUniversityApplicationDtoStatusEnum),
      );
    }
    if (object.applicationDate != null) {
      yield r'application_date';
      yield serializers.serialize(
        object.applicationDate,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateUniversityApplicationDto object, {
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
    required CreateUniversityApplicationDtoBuilder result,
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
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'university_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.universityName = valueDes;
          break;
        case r'country':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.country = valueDes;
          break;
        case r'program_applied':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programApplied = valueDes;
          break;
        case r'course':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.course = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateUniversityApplicationDtoStatusEnum,
                    ),
                  )
                  as CreateUniversityApplicationDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'application_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicationDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateUniversityApplicationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateUniversityApplicationDtoBuilder();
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

class CreateUniversityApplicationDtoStatusEnum extends EnumClass {
  /// Application status
  @BuiltValueEnumConst(wireName: r'pending')
  static const CreateUniversityApplicationDtoStatusEnum pending =
      _$createUniversityApplicationDtoStatusEnum_pending;

  /// Application status
  @BuiltValueEnumConst(wireName: r'drafting')
  static const CreateUniversityApplicationDtoStatusEnum drafting =
      _$createUniversityApplicationDtoStatusEnum_drafting;

  /// Application status
  @BuiltValueEnumConst(wireName: r'submitted')
  static const CreateUniversityApplicationDtoStatusEnum submitted =
      _$createUniversityApplicationDtoStatusEnum_submitted;

  /// Application status
  @BuiltValueEnumConst(wireName: r'under_review')
  static const CreateUniversityApplicationDtoStatusEnum underReview =
      _$createUniversityApplicationDtoStatusEnum_underReview;

  /// Application status
  @BuiltValueEnumConst(wireName: r'accepted')
  static const CreateUniversityApplicationDtoStatusEnum accepted =
      _$createUniversityApplicationDtoStatusEnum_accepted;

  /// Application status
  @BuiltValueEnumConst(wireName: r'waitlisted')
  static const CreateUniversityApplicationDtoStatusEnum waitlisted =
      _$createUniversityApplicationDtoStatusEnum_waitlisted;

  /// Application status
  @BuiltValueEnumConst(wireName: r'rejected')
  static const CreateUniversityApplicationDtoStatusEnum rejected =
      _$createUniversityApplicationDtoStatusEnum_rejected;

  /// Application status
  @BuiltValueEnumConst(wireName: r'enrolled')
  static const CreateUniversityApplicationDtoStatusEnum enrolled =
      _$createUniversityApplicationDtoStatusEnum_enrolled;

  static Serializer<CreateUniversityApplicationDtoStatusEnum> get serializer =>
      _$createUniversityApplicationDtoStatusEnumSerializer;

  const CreateUniversityApplicationDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CreateUniversityApplicationDtoStatusEnum> get values =>
      _$createUniversityApplicationDtoStatusEnumValues;
  static CreateUniversityApplicationDtoStatusEnum valueOf(String name) =>
      _$createUniversityApplicationDtoStatusEnumValueOf(name);
}
