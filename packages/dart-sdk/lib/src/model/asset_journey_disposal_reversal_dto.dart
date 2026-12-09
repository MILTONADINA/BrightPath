//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_disposal_reversal_dto.g.dart';

/// AssetJourneyDisposalReversalDto
///
/// Properties:
/// * [organizationId] - School-leaf organization id
/// * [intentId] - Stable intent id; a retry reuses it
/// * [custodyRecoverable]
/// * [custodyVerificationRef]
/// * [accountingRef]
/// * [reason]
@BuiltValue()
abstract class AssetJourneyDisposalReversalDto
    implements
        Built<
          AssetJourneyDisposalReversalDto,
          AssetJourneyDisposalReversalDtoBuilder
        > {
  /// School-leaf organization id
  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  /// Stable intent id; a retry reuses it
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'custodyRecoverable')
  bool get custodyRecoverable;

  @BuiltValueField(wireName: r'custodyVerificationRef')
  String? get custodyVerificationRef;

  @BuiltValueField(wireName: r'accountingRef')
  String get accountingRef;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  AssetJourneyDisposalReversalDto._();

  factory AssetJourneyDisposalReversalDto([
    void updates(AssetJourneyDisposalReversalDtoBuilder b),
  ]) = _$AssetJourneyDisposalReversalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyDisposalReversalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyDisposalReversalDto> get serializer =>
      _$AssetJourneyDisposalReversalDtoSerializer();
}

class _$AssetJourneyDisposalReversalDtoSerializer
    implements PrimitiveSerializer<AssetJourneyDisposalReversalDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyDisposalReversalDto,
    _$AssetJourneyDisposalReversalDto,
  ];

  @override
  final String wireName = r'AssetJourneyDisposalReversalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyDisposalReversalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organizationId';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'custodyRecoverable';
    yield serializers.serialize(
      object.custodyRecoverable,
      specifiedType: const FullType(bool),
    );
    if (object.custodyVerificationRef != null) {
      yield r'custodyVerificationRef';
      yield serializers.serialize(
        object.custodyVerificationRef,
        specifiedType: const FullType(String),
      );
    }
    yield r'accountingRef';
    yield serializers.serialize(
      object.accountingRef,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyDisposalReversalDto object, {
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
    required AssetJourneyDisposalReversalDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organizationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'custodyRecoverable':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.custodyRecoverable = valueDes;
          break;
        case r'custodyVerificationRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.custodyVerificationRef = valueDes;
          break;
        case r'accountingRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accountingRef = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyDisposalReversalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyDisposalReversalDtoBuilder();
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
