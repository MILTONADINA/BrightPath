//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/transcript_minimized_term_response_dto_year.dart';
import 'package:brightpath_api/src/model/transcript_minimized_subject_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_minimized_term_response_dto.g.dart';

/// TranscriptMinimizedTermResponseDto
///
/// Properties:
/// * [termId]
/// * [termName]
/// * [year]
/// * [subjects]
/// * [termAverage] - Term average rounded half-up to 2 places
@BuiltValue()
abstract class TranscriptMinimizedTermResponseDto
    implements
        Built<
          TranscriptMinimizedTermResponseDto,
          TranscriptMinimizedTermResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'termId')
  String get termId;

  @BuiltValueField(wireName: r'termName')
  String get termName;

  @BuiltValueField(wireName: r'year')
  TranscriptMinimizedTermResponseDtoYear get year;

  @BuiltValueField(wireName: r'subjects')
  BuiltList<TranscriptMinimizedSubjectResponseDto> get subjects;

  /// Term average rounded half-up to 2 places
  @BuiltValueField(wireName: r'termAverage')
  num get termAverage;

  TranscriptMinimizedTermResponseDto._();

  factory TranscriptMinimizedTermResponseDto([
    void updates(TranscriptMinimizedTermResponseDtoBuilder b),
  ]) = _$TranscriptMinimizedTermResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptMinimizedTermResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptMinimizedTermResponseDto> get serializer =>
      _$TranscriptMinimizedTermResponseDtoSerializer();
}

class _$TranscriptMinimizedTermResponseDtoSerializer
    implements PrimitiveSerializer<TranscriptMinimizedTermResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptMinimizedTermResponseDto,
    _$TranscriptMinimizedTermResponseDto,
  ];

  @override
  final String wireName = r'TranscriptMinimizedTermResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptMinimizedTermResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'termId';
    yield serializers.serialize(
      object.termId,
      specifiedType: const FullType(String),
    );
    yield r'termName';
    yield serializers.serialize(
      object.termName,
      specifiedType: const FullType(String),
    );
    yield r'year';
    yield serializers.serialize(
      object.year,
      specifiedType: const FullType(TranscriptMinimizedTermResponseDtoYear),
    );
    yield r'subjects';
    yield serializers.serialize(
      object.subjects,
      specifiedType: const FullType(BuiltList, [
        FullType(TranscriptMinimizedSubjectResponseDto),
      ]),
    );
    yield r'termAverage';
    yield serializers.serialize(
      object.termAverage,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptMinimizedTermResponseDto object, {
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
    required TranscriptMinimizedTermResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'termId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termId = valueDes;
          break;
        case r'termName':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termName = valueDes;
          break;
        case r'year':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TranscriptMinimizedTermResponseDtoYear,
                    ),
                  )
                  as TranscriptMinimizedTermResponseDtoYear;
          result.year.replace(valueDes);
          break;
        case r'subjects':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TranscriptMinimizedSubjectResponseDto),
                    ]),
                  )
                  as BuiltList<TranscriptMinimizedSubjectResponseDto>;
          result.subjects.replace(valueDes);
          break;
        case r'termAverage':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.termAverage = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranscriptMinimizedTermResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptMinimizedTermResponseDtoBuilder();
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
