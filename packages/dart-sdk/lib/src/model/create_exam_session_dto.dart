//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_exam_session_dto.g.dart';

/// CreateExamSessionDto
///
/// Properties:
/// * [name] - Session name
/// * [organizationId] - Organization ID (ignored; resolved from tenant server-side)
/// * [academicYearId] - Academic year ID
/// * [termId] - Term ID
/// * [examType] - Exam type
/// * [startDate] - Start date
/// * [endDate] - End date
/// * [status] - Status
@BuiltValue()
abstract class CreateExamSessionDto
    implements Built<CreateExamSessionDto, CreateExamSessionDtoBuilder> {
  /// Session name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Organization ID (ignored; resolved from tenant server-side)
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  /// Academic year ID
  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  /// Term ID
  @BuiltValueField(wireName: r'term_id')
  String? get termId;

  /// Exam type
  @BuiltValueField(wireName: r'exam_type')
  String? get examType;

  /// Start date
  @BuiltValueField(wireName: r'start_date')
  String get startDate;

  /// End date
  @BuiltValueField(wireName: r'end_date')
  String get endDate;

  /// Status
  @BuiltValueField(wireName: r'status')
  String? get status;

  CreateExamSessionDto._();

  factory CreateExamSessionDto([void updates(CreateExamSessionDtoBuilder b)]) =
      _$CreateExamSessionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateExamSessionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateExamSessionDto> get serializer =>
      _$CreateExamSessionDtoSerializer();
}

class _$CreateExamSessionDtoSerializer
    implements PrimitiveSerializer<CreateExamSessionDto> {
  @override
  final Iterable<Type> types = const [
    CreateExamSessionDto,
    _$CreateExamSessionDto,
  ];

  @override
  final String wireName = r'CreateExamSessionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateExamSessionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType(String),
      );
    }
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    if (object.termId != null) {
      yield r'term_id';
      yield serializers.serialize(
        object.termId,
        specifiedType: const FullType(String),
      );
    }
    if (object.examType != null) {
      yield r'exam_type';
      yield serializers.serialize(
        object.examType,
        specifiedType: const FullType(String),
      );
    }
    yield r'start_date';
    yield serializers.serialize(
      object.startDate,
      specifiedType: const FullType(String),
    );
    yield r'end_date';
    yield serializers.serialize(
      object.endDate,
      specifiedType: const FullType(String),
    );
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateExamSessionDto object, {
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
    required CreateExamSessionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'academic_year_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        case r'term_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termId = valueDes;
          break;
        case r'exam_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examType = valueDes;
          break;
        case r'start_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startDate = valueDes;
          break;
        case r'end_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endDate = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateExamSessionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateExamSessionDtoBuilder();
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
