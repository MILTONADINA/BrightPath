//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/transcript_minimized_term_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_minimized_document_fields_response_dto.g.dart';

/// TranscriptMinimizedDocumentFieldsResponseDto
///
/// Properties:
/// * [learnerName]
/// * [studentNumber]
/// * [courses]
/// * [issueDate]
@BuiltValue()
abstract class TranscriptMinimizedDocumentFieldsResponseDto
    implements
        Built<
          TranscriptMinimizedDocumentFieldsResponseDto,
          TranscriptMinimizedDocumentFieldsResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'learner_name')
  String? get learnerName;

  @BuiltValueField(wireName: r'student_number')
  String? get studentNumber;

  @BuiltValueField(wireName: r'courses')
  BuiltList<TranscriptMinimizedTermResponseDto>? get courses;

  @BuiltValueField(wireName: r'issue_date')
  DateTime? get issueDate;

  TranscriptMinimizedDocumentFieldsResponseDto._();

  factory TranscriptMinimizedDocumentFieldsResponseDto([
    void updates(TranscriptMinimizedDocumentFieldsResponseDtoBuilder b),
  ]) = _$TranscriptMinimizedDocumentFieldsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TranscriptMinimizedDocumentFieldsResponseDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptMinimizedDocumentFieldsResponseDto>
  get serializer => _$TranscriptMinimizedDocumentFieldsResponseDtoSerializer();
}

class _$TranscriptMinimizedDocumentFieldsResponseDtoSerializer
    implements
        PrimitiveSerializer<TranscriptMinimizedDocumentFieldsResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptMinimizedDocumentFieldsResponseDto,
    _$TranscriptMinimizedDocumentFieldsResponseDto,
  ];

  @override
  final String wireName = r'TranscriptMinimizedDocumentFieldsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptMinimizedDocumentFieldsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.learnerName != null) {
      yield r'learner_name';
      yield serializers.serialize(
        object.learnerName,
        specifiedType: const FullType(String),
      );
    }
    if (object.studentNumber != null) {
      yield r'student_number';
      yield serializers.serialize(
        object.studentNumber,
        specifiedType: const FullType(String),
      );
    }
    if (object.courses != null) {
      yield r'courses';
      yield serializers.serialize(
        object.courses,
        specifiedType: const FullType(BuiltList, [
          FullType(TranscriptMinimizedTermResponseDto),
        ]),
      );
    }
    if (object.issueDate != null) {
      yield r'issue_date';
      yield serializers.serialize(
        object.issueDate,
        specifiedType: const FullType(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptMinimizedDocumentFieldsResponseDto object, {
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
    required TranscriptMinimizedDocumentFieldsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'learner_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerName = valueDes;
          break;
        case r'student_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentNumber = valueDes;
          break;
        case r'courses':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TranscriptMinimizedTermResponseDto),
                    ]),
                  )
                  as BuiltList<TranscriptMinimizedTermResponseDto>;
          result.courses.replace(valueDes);
          break;
        case r'issue_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.issueDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranscriptMinimizedDocumentFieldsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptMinimizedDocumentFieldsResponseDtoBuilder();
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
