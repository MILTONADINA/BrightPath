//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tvet_placement_log_sync_record_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_placement_log_sync_result_dto.g.dart';

/// TvetPlacementLogSyncResultDto
///
/// Properties:
/// * [outcome] - duplicate: the identity was already stored with identical content; the stored version is returned and nothing new is written
/// * [sync_]
/// * [currentEntryVersion] - Current version of the stored entry
/// * [superseded] - The entry was later corrected by a superseding entry
/// * [claimStatus] - A synced entry is a claim until attested
/// * [verification] - A timestamp, device or sync alone never verifies work
@BuiltValue()
abstract class TvetPlacementLogSyncResultDto
    implements
        Built<
          TvetPlacementLogSyncResultDto,
          TvetPlacementLogSyncResultDtoBuilder
        > {
  /// duplicate: the identity was already stored with identical content; the stored version is returned and nothing new is written
  @BuiltValueField(wireName: r'outcome')
  TvetPlacementLogSyncResultDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  created,  duplicate,  };

  @BuiltValueField(wireName: r'sync')
  TvetPlacementLogSyncRecordDto get sync_;

  /// Current version of the stored entry
  @BuiltValueField(wireName: r'current_entry_version')
  num get currentEntryVersion;

  /// The entry was later corrected by a superseding entry
  @BuiltValueField(wireName: r'superseded')
  bool get superseded;

  /// A synced entry is a claim until attested
  @BuiltValueField(wireName: r'claim_status')
  TvetPlacementLogSyncResultDtoClaimStatusEnum get claimStatus;
  // enum claimStatusEnum {  claimed,  };

  /// A timestamp, device or sync alone never verifies work
  @BuiltValueField(wireName: r'verification')
  TvetPlacementLogSyncResultDtoVerificationEnum get verification;
  // enum verificationEnum {  unverified_claim,  };

  TvetPlacementLogSyncResultDto._();

  factory TvetPlacementLogSyncResultDto([
    void updates(TvetPlacementLogSyncResultDtoBuilder b),
  ]) = _$TvetPlacementLogSyncResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetPlacementLogSyncResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetPlacementLogSyncResultDto> get serializer =>
      _$TvetPlacementLogSyncResultDtoSerializer();
}

class _$TvetPlacementLogSyncResultDtoSerializer
    implements PrimitiveSerializer<TvetPlacementLogSyncResultDto> {
  @override
  final Iterable<Type> types = const [
    TvetPlacementLogSyncResultDto,
    _$TvetPlacementLogSyncResultDto,
  ];

  @override
  final String wireName = r'TvetPlacementLogSyncResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetPlacementLogSyncResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(TvetPlacementLogSyncResultDtoOutcomeEnum),
    );
    yield r'sync';
    yield serializers.serialize(
      object.sync_,
      specifiedType: const FullType(TvetPlacementLogSyncRecordDto),
    );
    yield r'current_entry_version';
    yield serializers.serialize(
      object.currentEntryVersion,
      specifiedType: const FullType(num),
    );
    yield r'superseded';
    yield serializers.serialize(
      object.superseded,
      specifiedType: const FullType(bool),
    );
    yield r'claim_status';
    yield serializers.serialize(
      object.claimStatus,
      specifiedType: const FullType(
        TvetPlacementLogSyncResultDtoClaimStatusEnum,
      ),
    );
    yield r'verification';
    yield serializers.serialize(
      object.verification,
      specifiedType: const FullType(
        TvetPlacementLogSyncResultDtoVerificationEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetPlacementLogSyncResultDto object, {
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
    required TvetPlacementLogSyncResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TvetPlacementLogSyncResultDtoOutcomeEnum,
                    ),
                  )
                  as TvetPlacementLogSyncResultDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'sync':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TvetPlacementLogSyncRecordDto,
                    ),
                  )
                  as TvetPlacementLogSyncRecordDto;
          result.sync_.replace(valueDes);
          break;
        case r'current_entry_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.currentEntryVersion = valueDes;
          break;
        case r'superseded':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.superseded = valueDes;
          break;
        case r'claim_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TvetPlacementLogSyncResultDtoClaimStatusEnum,
                    ),
                  )
                  as TvetPlacementLogSyncResultDtoClaimStatusEnum;
          result.claimStatus = valueDes;
          break;
        case r'verification':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TvetPlacementLogSyncResultDtoVerificationEnum,
                    ),
                  )
                  as TvetPlacementLogSyncResultDtoVerificationEnum;
          result.verification = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetPlacementLogSyncResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetPlacementLogSyncResultDtoBuilder();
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

class TvetPlacementLogSyncResultDtoOutcomeEnum extends EnumClass {
  /// duplicate: the identity was already stored with identical content; the stored version is returned and nothing new is written
  @BuiltValueEnumConst(wireName: r'created')
  static const TvetPlacementLogSyncResultDtoOutcomeEnum created =
      _$tvetPlacementLogSyncResultDtoOutcomeEnum_created;

  /// duplicate: the identity was already stored with identical content; the stored version is returned and nothing new is written
  @BuiltValueEnumConst(wireName: r'duplicate')
  static const TvetPlacementLogSyncResultDtoOutcomeEnum duplicate =
      _$tvetPlacementLogSyncResultDtoOutcomeEnum_duplicate;

  static Serializer<TvetPlacementLogSyncResultDtoOutcomeEnum> get serializer =>
      _$tvetPlacementLogSyncResultDtoOutcomeEnumSerializer;

  const TvetPlacementLogSyncResultDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<TvetPlacementLogSyncResultDtoOutcomeEnum> get values =>
      _$tvetPlacementLogSyncResultDtoOutcomeEnumValues;
  static TvetPlacementLogSyncResultDtoOutcomeEnum valueOf(String name) =>
      _$tvetPlacementLogSyncResultDtoOutcomeEnumValueOf(name);
}

class TvetPlacementLogSyncResultDtoClaimStatusEnum extends EnumClass {
  /// A synced entry is a claim until attested
  @BuiltValueEnumConst(wireName: r'claimed')
  static const TvetPlacementLogSyncResultDtoClaimStatusEnum claimed =
      _$tvetPlacementLogSyncResultDtoClaimStatusEnum_claimed;

  static Serializer<TvetPlacementLogSyncResultDtoClaimStatusEnum>
  get serializer => _$tvetPlacementLogSyncResultDtoClaimStatusEnumSerializer;

  const TvetPlacementLogSyncResultDtoClaimStatusEnum._(String name)
    : super(name);

  static BuiltSet<TvetPlacementLogSyncResultDtoClaimStatusEnum> get values =>
      _$tvetPlacementLogSyncResultDtoClaimStatusEnumValues;
  static TvetPlacementLogSyncResultDtoClaimStatusEnum valueOf(String name) =>
      _$tvetPlacementLogSyncResultDtoClaimStatusEnumValueOf(name);
}

class TvetPlacementLogSyncResultDtoVerificationEnum extends EnumClass {
  /// A timestamp, device or sync alone never verifies work
  @BuiltValueEnumConst(wireName: r'unverified_claim')
  static const TvetPlacementLogSyncResultDtoVerificationEnum unverifiedClaim =
      _$tvetPlacementLogSyncResultDtoVerificationEnum_unverifiedClaim;

  static Serializer<TvetPlacementLogSyncResultDtoVerificationEnum>
  get serializer => _$tvetPlacementLogSyncResultDtoVerificationEnumSerializer;

  const TvetPlacementLogSyncResultDtoVerificationEnum._(String name)
    : super(name);

  static BuiltSet<TvetPlacementLogSyncResultDtoVerificationEnum> get values =>
      _$tvetPlacementLogSyncResultDtoVerificationEnumValues;
  static TvetPlacementLogSyncResultDtoVerificationEnum valueOf(String name) =>
      _$tvetPlacementLogSyncResultDtoVerificationEnumValueOf(name);
}
