//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/duty_pair_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'duty_rule_draft_response_dto.g.dart';

/// DutyRuleDraftResponseDto
///
/// Properties:
/// * [id]
/// * [baseVersion]
/// * [pairs]
/// * [reason]
/// * [draftedBy]
/// * [draftedAt]
/// * [replayed]
@BuiltValue()
abstract class DutyRuleDraftResponseDto
    implements
        Built<DutyRuleDraftResponseDto, DutyRuleDraftResponseDtoBuilder> {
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

  DutyRuleDraftResponseDto._();

  factory DutyRuleDraftResponseDto(
          [void updates(DutyRuleDraftResponseDtoBuilder b)]) =
      _$DutyRuleDraftResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DutyRuleDraftResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DutyRuleDraftResponseDto> get serializer =>
      _$DutyRuleDraftResponseDtoSerializer();
}

class _$DutyRuleDraftResponseDtoSerializer
    implements PrimitiveSerializer<DutyRuleDraftResponseDto> {
  @override
  final Iterable<Type> types = const [
    DutyRuleDraftResponseDto,
    _$DutyRuleDraftResponseDto
  ];

  @override
  final String wireName = r'DutyRuleDraftResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DutyRuleDraftResponseDto object, {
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
  }

  @override
  Object serialize(
    Serializers serializers,
    DutyRuleDraftResponseDto object, {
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
    required DutyRuleDraftResponseDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DutyRuleDraftResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DutyRuleDraftResponseDtoBuilder();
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
