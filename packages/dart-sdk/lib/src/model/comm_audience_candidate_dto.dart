//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_audience_candidate_dto.g.dart';

/// CommAudienceCandidateDto
///
/// Properties:
/// * [relationshipId]
/// * [guardianName]
/// * [learnerName]
@BuiltValue()
abstract class CommAudienceCandidateDto
    implements
        Built<CommAudienceCandidateDto, CommAudienceCandidateDtoBuilder> {
  @BuiltValueField(wireName: r'relationship_id')
  String get relationshipId;

  @BuiltValueField(wireName: r'guardian_name')
  String get guardianName;

  @BuiltValueField(wireName: r'learner_name')
  String get learnerName;

  CommAudienceCandidateDto._();

  factory CommAudienceCandidateDto(
          [void updates(CommAudienceCandidateDtoBuilder b)]) =
      _$CommAudienceCandidateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommAudienceCandidateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommAudienceCandidateDto> get serializer =>
      _$CommAudienceCandidateDtoSerializer();
}

class _$CommAudienceCandidateDtoSerializer
    implements PrimitiveSerializer<CommAudienceCandidateDto> {
  @override
  final Iterable<Type> types = const [
    CommAudienceCandidateDto,
    _$CommAudienceCandidateDto
  ];

  @override
  final String wireName = r'CommAudienceCandidateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommAudienceCandidateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'relationship_id';
    yield serializers.serialize(
      object.relationshipId,
      specifiedType: const FullType(String),
    );
    yield r'guardian_name';
    yield serializers.serialize(
      object.guardianName,
      specifiedType: const FullType(String),
    );
    yield r'learner_name';
    yield serializers.serialize(
      object.learnerName,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommAudienceCandidateDto object, {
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
    required CommAudienceCandidateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'relationship_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.relationshipId = valueDes;
          break;
        case r'guardian_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.guardianName = valueDes;
          break;
        case r'learner_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.learnerName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommAudienceCandidateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommAudienceCandidateDtoBuilder();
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
