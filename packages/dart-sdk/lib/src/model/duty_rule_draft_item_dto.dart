//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/duty_pair_dto.dart';
import 'package:brightpath_api/src/model/duty_rule_publication_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/duty_rule_approval_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'duty_rule_draft_item_dto.g.dart';

/// DutyRuleDraftItemDto
///
/// Properties:
/// * [id]
/// * [baseVersion]
/// * [pairs]
/// * [reason]
/// * [draftedBy]
/// * [draftedAt]
/// * [replayed]
/// * [approval]
/// * [publication]
@BuiltValue()
abstract class DutyRuleDraftItemDto
    implements Built<DutyRuleDraftItemDto, DutyRuleDraftItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'pairs')
  BuiltList<DutyPairDto> get pairs;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'drafted_by')
  String get draftedBy;

  @BuiltValueField(wireName: r'drafted_at')
  DateTime get draftedAt;

  @BuiltValueField(wireName: r'replayed')
  bool? get replayed;

  @BuiltValueField(wireName: r'approval')
  DutyRuleApprovalResponseDto? get approval;

  @BuiltValueField(wireName: r'publication')
  DutyRulePublicationResponseDto? get publication;

  DutyRuleDraftItemDto._();

  factory DutyRuleDraftItemDto([void updates(DutyRuleDraftItemDtoBuilder b)]) =
      _$DutyRuleDraftItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DutyRuleDraftItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DutyRuleDraftItemDto> get serializer =>
      _$DutyRuleDraftItemDtoSerializer();
}

class _$DutyRuleDraftItemDtoSerializer
    implements PrimitiveSerializer<DutyRuleDraftItemDto> {
  @override
  final Iterable<Type> types = const [
    DutyRuleDraftItemDto,
    _$DutyRuleDraftItemDto
  ];

  @override
  final String wireName = r'DutyRuleDraftItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DutyRuleDraftItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'pairs';
    yield serializers.serialize(
      object.pairs,
      specifiedType: const FullType(BuiltList, [FullType(DutyPairDto)]),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'drafted_by';
    yield serializers.serialize(
      object.draftedBy,
      specifiedType: const FullType(String),
    );
    yield r'drafted_at';
    yield serializers.serialize(
      object.draftedAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.replayed != null) {
      yield r'replayed';
      yield serializers.serialize(
        object.replayed,
        specifiedType: const FullType(bool),
      );
    }
    yield r'approval';
    yield object.approval == null
        ? null
        : serializers.serialize(
            object.approval,
            specifiedType: const FullType.nullable(DutyRuleApprovalResponseDto),
          );
    yield r'publication';
    yield object.publication == null
        ? null
        : serializers.serialize(
            object.publication,
            specifiedType:
                const FullType.nullable(DutyRulePublicationResponseDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    DutyRuleDraftItemDto object, {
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
    required DutyRuleDraftItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'base_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersion = valueDes;
          break;
        case r'pairs':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(DutyPairDto)]),
          ) as BuiltList<DutyPairDto>;
          result.pairs.replace(valueDes);
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'drafted_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftedBy = valueDes;
          break;
        case r'drafted_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.draftedAt = valueDes;
          break;
        case r'replayed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.replayed = valueDes;
          break;
        case r'approval':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DutyRuleApprovalResponseDto),
          ) as DutyRuleApprovalResponseDto?;
          if (valueDes == null) continue;
          result.approval.replace(valueDes);
          break;
        case r'publication':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType.nullable(DutyRulePublicationResponseDto),
          ) as DutyRulePublicationResponseDto?;
          if (valueDes == null) continue;
          result.publication.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DutyRuleDraftItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DutyRuleDraftItemDtoBuilder();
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
