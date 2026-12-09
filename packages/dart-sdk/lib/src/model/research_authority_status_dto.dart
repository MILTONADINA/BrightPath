//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/research_authority_action_dto.dart';
import 'package:brightpath_api/src/model/research_authority_family_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_authority_status_dto.g.dart';

/// ResearchAuthorityStatusDto
///
/// Properties:
/// * [projectId]
/// * [proposalVersion]
/// * [actions]
/// * [families]
@BuiltValue()
abstract class ResearchAuthorityStatusDto
    implements
        Built<ResearchAuthorityStatusDto, ResearchAuthorityStatusDtoBuilder> {
  @BuiltValueField(wireName: r'project_id')
  String get projectId;

  @BuiltValueField(wireName: r'proposal_version')
  num get proposalVersion;

  @BuiltValueField(wireName: r'actions')
  BuiltList<ResearchAuthorityActionDto> get actions;

  @BuiltValueField(wireName: r'families')
  BuiltList<ResearchAuthorityFamilyDto> get families;

  ResearchAuthorityStatusDto._();

  factory ResearchAuthorityStatusDto([
    void updates(ResearchAuthorityStatusDtoBuilder b),
  ]) = _$ResearchAuthorityStatusDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchAuthorityStatusDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchAuthorityStatusDto> get serializer =>
      _$ResearchAuthorityStatusDtoSerializer();
}

class _$ResearchAuthorityStatusDtoSerializer
    implements PrimitiveSerializer<ResearchAuthorityStatusDto> {
  @override
  final Iterable<Type> types = const [
    ResearchAuthorityStatusDto,
    _$ResearchAuthorityStatusDto,
  ];

  @override
  final String wireName = r'ResearchAuthorityStatusDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchAuthorityStatusDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'project_id';
    yield serializers.serialize(
      object.projectId,
      specifiedType: const FullType(String),
    );
    yield r'proposal_version';
    yield serializers.serialize(
      object.proposalVersion,
      specifiedType: const FullType(num),
    );
    yield r'actions';
    yield serializers.serialize(
      object.actions,
      specifiedType: const FullType(BuiltList, [
        FullType(ResearchAuthorityActionDto),
      ]),
    );
    yield r'families';
    yield serializers.serialize(
      object.families,
      specifiedType: const FullType(BuiltList, [
        FullType(ResearchAuthorityFamilyDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResearchAuthorityStatusDto object, {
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
    required ResearchAuthorityStatusDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'project_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.projectId = valueDes;
          break;
        case r'proposal_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.proposalVersion = valueDes;
          break;
        case r'actions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ResearchAuthorityActionDto),
                    ]),
                  )
                  as BuiltList<ResearchAuthorityActionDto>;
          result.actions.replace(valueDes);
          break;
        case r'families':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ResearchAuthorityFamilyDto),
                    ]),
                  )
                  as BuiltList<ResearchAuthorityFamilyDto>;
          result.families.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResearchAuthorityStatusDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchAuthorityStatusDtoBuilder();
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
