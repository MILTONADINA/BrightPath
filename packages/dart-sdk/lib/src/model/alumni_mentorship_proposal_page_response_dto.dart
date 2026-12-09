//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/alumni_mentorship_proposal_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_mentorship_proposal_page_response_dto.g.dart';

/// AlumniMentorshipProposalPageResponseDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class AlumniMentorshipProposalPageResponseDto
    implements
        Built<
          AlumniMentorshipProposalPageResponseDto,
          AlumniMentorshipProposalPageResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<AlumniMentorshipProposalResponseDto> get data;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  AlumniMentorshipProposalPageResponseDto._();

  factory AlumniMentorshipProposalPageResponseDto([
    void updates(AlumniMentorshipProposalPageResponseDtoBuilder b),
  ]) = _$AlumniMentorshipProposalPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniMentorshipProposalPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniMentorshipProposalPageResponseDto> get serializer =>
      _$AlumniMentorshipProposalPageResponseDtoSerializer();
}

class _$AlumniMentorshipProposalPageResponseDtoSerializer
    implements PrimitiveSerializer<AlumniMentorshipProposalPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniMentorshipProposalPageResponseDto,
    _$AlumniMentorshipProposalPageResponseDto,
  ];

  @override
  final String wireName = r'AlumniMentorshipProposalPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniMentorshipProposalPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniMentorshipProposalResponseDto),
      ]),
    );
    yield r'nextCursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniMentorshipProposalPageResponseDto object, {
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
    required AlumniMentorshipProposalPageResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AlumniMentorshipProposalResponseDto),
                    ]),
                  )
                  as BuiltList<AlumniMentorshipProposalResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'nextCursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniMentorshipProposalPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniMentorshipProposalPageResponseDtoBuilder();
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
