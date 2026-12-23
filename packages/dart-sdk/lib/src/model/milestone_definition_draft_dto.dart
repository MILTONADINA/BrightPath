//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'milestone_definition_draft_dto.g.dart';

/// MilestoneDefinitionDraftDto
///
/// Properties:
/// * [schoolId] - School leaf organization id
/// * [intentId] - Idempotency key of this write
/// * [effectiveFrom]
/// * [reason]
/// * [ends] - This version ends the record
/// * [milestoneId] - Omit for a new definition; its record key is returned
/// * [domain]
/// * [milestoneName]
/// * [description]
/// * [ageRangeMonthsMin]
/// * [ageRangeMonthsMax]
/// * [indicators]
/// * [sortOrder]
@BuiltValue()
abstract class MilestoneDefinitionDraftDto
    implements
        Built<MilestoneDefinitionDraftDto, MilestoneDefinitionDraftDtoBuilder> {
  /// School leaf organization id
  @BuiltValueField(wireName: r'school_id')
  String get schoolId;

  /// Idempotency key of this write
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// This version ends the record
  @BuiltValueField(wireName: r'ends')
  bool? get ends;

  /// Omit for a new definition; its record key is returned
  @BuiltValueField(wireName: r'milestone_id')
  String? get milestoneId;

  @BuiltValueField(wireName: r'domain')
  String get domain;

  @BuiltValueField(wireName: r'milestone_name')
  String get milestoneName;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'age_range_months_min')
  num get ageRangeMonthsMin;

  @BuiltValueField(wireName: r'age_range_months_max')
  num get ageRangeMonthsMax;

  @BuiltValueField(wireName: r'indicators')
  BuiltList<String> get indicators;

  @BuiltValueField(wireName: r'sort_order')
  num? get sortOrder;

  MilestoneDefinitionDraftDto._();

  factory MilestoneDefinitionDraftDto(
          [void updates(MilestoneDefinitionDraftDtoBuilder b)]) =
      _$MilestoneDefinitionDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MilestoneDefinitionDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MilestoneDefinitionDraftDto> get serializer =>
      _$MilestoneDefinitionDraftDtoSerializer();
}

class _$MilestoneDefinitionDraftDtoSerializer
    implements PrimitiveSerializer<MilestoneDefinitionDraftDto> {
  @override
  final Iterable<Type> types = const [
    MilestoneDefinitionDraftDto,
    _$MilestoneDefinitionDraftDto
  ];

  @override
  final String wireName = r'MilestoneDefinitionDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MilestoneDefinitionDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'school_id';
    yield serializers.serialize(
      object.schoolId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.ends != null) {
      yield r'ends';
      yield serializers.serialize(
        object.ends,
        specifiedType: const FullType(bool),
      );
    }
    if (object.milestoneId != null) {
      yield r'milestone_id';
      yield serializers.serialize(
        object.milestoneId,
        specifiedType: const FullType(String),
      );
    }
    yield r'domain';
    yield serializers.serialize(
      object.domain,
      specifiedType: const FullType(String),
    );
    yield r'milestone_name';
    yield serializers.serialize(
      object.milestoneName,
      specifiedType: const FullType(String),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    yield r'age_range_months_min';
    yield serializers.serialize(
      object.ageRangeMonthsMin,
      specifiedType: const FullType(num),
    );
    yield r'age_range_months_max';
    yield serializers.serialize(
      object.ageRangeMonthsMax,
      specifiedType: const FullType(num),
    );
    yield r'indicators';
    yield serializers.serialize(
      object.indicators,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.sortOrder != null) {
      yield r'sort_order';
      yield serializers.serialize(
        object.sortOrder,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    MilestoneDefinitionDraftDto object, {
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
    required MilestoneDefinitionDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'school_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.schoolId = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'ends':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.ends = valueDes;
          break;
        case r'milestone_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.milestoneId = valueDes;
          break;
        case r'domain':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.domain = valueDes;
          break;
        case r'milestone_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.milestoneName = valueDes;
          break;
        case r'description':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.description = valueDes;
          break;
        case r'age_range_months_min':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.ageRangeMonthsMin = valueDes;
          break;
        case r'age_range_months_max':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.ageRangeMonthsMax = valueDes;
          break;
        case r'indicators':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.indicators.replace(valueDes);
          break;
        case r'sort_order':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.sortOrder = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MilestoneDefinitionDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MilestoneDefinitionDraftDtoBuilder();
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
