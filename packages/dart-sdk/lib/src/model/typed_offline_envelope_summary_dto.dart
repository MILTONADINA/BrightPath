//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/typed_offline_envelope_versions_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/typed_offline_envelope_authority_dto.dart';
import 'package:brightpath_api/src/model/typed_offline_envelope_limits_dto.dart';
import 'package:brightpath_api/src/model/typed_offline_envelope_stale_state_dto.dart';
import 'package:brightpath_api/src/model/typed_offline_envelope_partition_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'typed_offline_envelope_summary_dto.g.dart';

/// TypedOfflineEnvelopeSummaryDto
///
/// Properties:
/// * [journeyId]
/// * [preloadAuthority]
/// * [partition]
/// * [versions]
/// * [limits]
/// * [staleState]
/// * [localResultLabel]
/// * [deviceLossRpoStatement] - Explicit device-loss-before-sync RPO limitation (FR-002)
@BuiltValue()
abstract class TypedOfflineEnvelopeSummaryDto
    implements
        Built<
          TypedOfflineEnvelopeSummaryDto,
          TypedOfflineEnvelopeSummaryDtoBuilder
        > {
  @BuiltValueField(wireName: r'journey_id')
  String get journeyId;

  @BuiltValueField(wireName: r'preload_authority')
  TypedOfflineEnvelopeAuthorityDto get preloadAuthority;

  @BuiltValueField(wireName: r'partition')
  TypedOfflineEnvelopePartitionDto get partition;

  @BuiltValueField(wireName: r'versions')
  TypedOfflineEnvelopeVersionsDto get versions;

  @BuiltValueField(wireName: r'limits')
  TypedOfflineEnvelopeLimitsDto get limits;

  @BuiltValueField(wireName: r'stale_state')
  TypedOfflineEnvelopeStaleStateDto get staleState;

  @BuiltValueField(wireName: r'local_result_label')
  TypedOfflineEnvelopeSummaryDtoLocalResultLabelEnum get localResultLabel;
  // enum localResultLabelEnum {  LOCAL_PENDING,  };

  /// Explicit device-loss-before-sync RPO limitation (FR-002)
  @BuiltValueField(wireName: r'device_loss_rpo_statement')
  String get deviceLossRpoStatement;

  TypedOfflineEnvelopeSummaryDto._();

  factory TypedOfflineEnvelopeSummaryDto([
    void updates(TypedOfflineEnvelopeSummaryDtoBuilder b),
  ]) = _$TypedOfflineEnvelopeSummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TypedOfflineEnvelopeSummaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TypedOfflineEnvelopeSummaryDto> get serializer =>
      _$TypedOfflineEnvelopeSummaryDtoSerializer();
}

class _$TypedOfflineEnvelopeSummaryDtoSerializer
    implements PrimitiveSerializer<TypedOfflineEnvelopeSummaryDto> {
  @override
  final Iterable<Type> types = const [
    TypedOfflineEnvelopeSummaryDto,
    _$TypedOfflineEnvelopeSummaryDto,
  ];

  @override
  final String wireName = r'TypedOfflineEnvelopeSummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TypedOfflineEnvelopeSummaryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'journey_id';
    yield serializers.serialize(
      object.journeyId,
      specifiedType: const FullType(String),
    );
    yield r'preload_authority';
    yield serializers.serialize(
      object.preloadAuthority,
      specifiedType: const FullType(TypedOfflineEnvelopeAuthorityDto),
    );
    yield r'partition';
    yield serializers.serialize(
      object.partition,
      specifiedType: const FullType(TypedOfflineEnvelopePartitionDto),
    );
    yield r'versions';
    yield serializers.serialize(
      object.versions,
      specifiedType: const FullType(TypedOfflineEnvelopeVersionsDto),
    );
    yield r'limits';
    yield serializers.serialize(
      object.limits,
      specifiedType: const FullType(TypedOfflineEnvelopeLimitsDto),
    );
    yield r'stale_state';
    yield serializers.serialize(
      object.staleState,
      specifiedType: const FullType(TypedOfflineEnvelopeStaleStateDto),
    );
    yield r'local_result_label';
    yield serializers.serialize(
      object.localResultLabel,
      specifiedType: const FullType(
        TypedOfflineEnvelopeSummaryDtoLocalResultLabelEnum,
      ),
    );
    yield r'device_loss_rpo_statement';
    yield serializers.serialize(
      object.deviceLossRpoStatement,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TypedOfflineEnvelopeSummaryDto object, {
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
    required TypedOfflineEnvelopeSummaryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'journey_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.journeyId = valueDes;
          break;
        case r'preload_authority':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TypedOfflineEnvelopeAuthorityDto,
                    ),
                  )
                  as TypedOfflineEnvelopeAuthorityDto;
          result.preloadAuthority.replace(valueDes);
          break;
        case r'partition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TypedOfflineEnvelopePartitionDto,
                    ),
                  )
                  as TypedOfflineEnvelopePartitionDto;
          result.partition.replace(valueDes);
          break;
        case r'versions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TypedOfflineEnvelopeVersionsDto,
                    ),
                  )
                  as TypedOfflineEnvelopeVersionsDto;
          result.versions.replace(valueDes);
          break;
        case r'limits':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TypedOfflineEnvelopeLimitsDto,
                    ),
                  )
                  as TypedOfflineEnvelopeLimitsDto;
          result.limits.replace(valueDes);
          break;
        case r'stale_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TypedOfflineEnvelopeStaleStateDto,
                    ),
                  )
                  as TypedOfflineEnvelopeStaleStateDto;
          result.staleState.replace(valueDes);
          break;
        case r'local_result_label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TypedOfflineEnvelopeSummaryDtoLocalResultLabelEnum,
                    ),
                  )
                  as TypedOfflineEnvelopeSummaryDtoLocalResultLabelEnum;
          result.localResultLabel = valueDes;
          break;
        case r'device_loss_rpo_statement':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deviceLossRpoStatement = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TypedOfflineEnvelopeSummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TypedOfflineEnvelopeSummaryDtoBuilder();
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

class TypedOfflineEnvelopeSummaryDtoLocalResultLabelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LOCAL_PENDING')
  static const TypedOfflineEnvelopeSummaryDtoLocalResultLabelEnum
  LOCAL_PENDING =
      _$typedOfflineEnvelopeSummaryDtoLocalResultLabelEnum_LOCAL_PENDING;

  static Serializer<TypedOfflineEnvelopeSummaryDtoLocalResultLabelEnum>
  get serializer =>
      _$typedOfflineEnvelopeSummaryDtoLocalResultLabelEnumSerializer;

  const TypedOfflineEnvelopeSummaryDtoLocalResultLabelEnum._(String name)
    : super(name);

  static BuiltSet<TypedOfflineEnvelopeSummaryDtoLocalResultLabelEnum>
  get values => _$typedOfflineEnvelopeSummaryDtoLocalResultLabelEnumValues;
  static TypedOfflineEnvelopeSummaryDtoLocalResultLabelEnum valueOf(
    String name,
  ) => _$typedOfflineEnvelopeSummaryDtoLocalResultLabelEnumValueOf(name);
}
