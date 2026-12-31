//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'duty_rule_approval_response_dto.g.dart';

/// DutyRuleApprovalResponseDto
///
/// Properties:
/// * [draftId]
/// * [approvedBy]
/// * [approvedAt]
/// * [replayed]
@BuiltValue()
abstract class DutyRuleApprovalResponseDto
    implements
        Built<DutyRuleApprovalResponseDto, DutyRuleApprovalResponseDtoBuilder> {
  @BuiltValueField(wireName: r'draft_id')
  String get draftId;

  @BuiltValueField(wireName: r'approved_by')
  String get approvedBy;

  @BuiltValueField(wireName: r'approved_at')
  DateTime get approvedAt;

  @BuiltValueField(wireName: r'replayed')
  bool? get replayed;

  DutyRuleApprovalResponseDto._();

  factory DutyRuleApprovalResponseDto(
          [void updates(DutyRuleApprovalResponseDtoBuilder b)]) =
      _$DutyRuleApprovalResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DutyRuleApprovalResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DutyRuleApprovalResponseDto> get serializer =>
      _$DutyRuleApprovalResponseDtoSerializer();
}

class _$DutyRuleApprovalResponseDtoSerializer
    implements PrimitiveSerializer<DutyRuleApprovalResponseDto> {
  @override
  final Iterable<Type> types = const [
    DutyRuleApprovalResponseDto,
    _$DutyRuleApprovalResponseDto
  ];

  @override
  final String wireName = r'DutyRuleApprovalResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DutyRuleApprovalResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'draft_id';
    yield serializers.serialize(
      object.draftId,
      specifiedType: const FullType(String),
    );
    yield r'approved_by';
    yield serializers.serialize(
      object.approvedBy,
      specifiedType: const FullType(String),
    );
    yield r'approved_at';
    yield serializers.serialize(
      object.approvedAt,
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
    DutyRuleApprovalResponseDto object, {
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
    required DutyRuleApprovalResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'draft_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftId = valueDes;
          break;
        case r'approved_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.approvedBy = valueDes;
          break;
        case r'approved_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.approvedAt = valueDes;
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
  DutyRuleApprovalResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DutyRuleApprovalResponseDtoBuilder();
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
