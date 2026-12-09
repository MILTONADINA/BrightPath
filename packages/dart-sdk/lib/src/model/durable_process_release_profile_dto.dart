//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/durable_process_activation_summary_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_release_profile_dto.g.dart';

/// DurableProcessReleaseProfileDto
///
/// Properties:
/// * [profileId]
/// * [state]
/// * [manifestDigest]
/// * [receiptId]
/// * [operations] - Executable operation ids. Empty unless ENABLED with currently verified authority.
/// * [allowedNextStates]
/// * [activations] - Most recent activations for this profile (at most 25).
@BuiltValue()
abstract class DurableProcessReleaseProfileDto
    implements
        Built<
          DurableProcessReleaseProfileDto,
          DurableProcessReleaseProfileDtoBuilder
        > {
  @BuiltValueField(wireName: r'profile_id')
  String get profileId;

  @BuiltValueField(wireName: r'state')
  DurableProcessReleaseProfileDtoStateEnum? get state;
  // enum stateEnum {  DISABLED,  STAGED,  ENABLED,  SUSPENDED,  REVOKED,  EXPIRED,  SUPERSEDED,  };

  @BuiltValueField(wireName: r'manifest_digest')
  String? get manifestDigest;

  @BuiltValueField(wireName: r'receipt_id')
  String? get receiptId;

  /// Executable operation ids. Empty unless ENABLED with currently verified authority.
  @BuiltValueField(wireName: r'operations')
  BuiltList<String> get operations;

  @BuiltValueField(wireName: r'allowed_next_states')
  BuiltList<DurableProcessReleaseProfileDtoAllowedNextStatesEnum>
  get allowedNextStates;
  // enum allowedNextStatesEnum {  DISABLED,  STAGED,  ENABLED,  SUSPENDED,  REVOKED,  EXPIRED,  SUPERSEDED,  };

  /// Most recent activations for this profile (at most 25).
  @BuiltValueField(wireName: r'activations')
  BuiltList<DurableProcessActivationSummaryDto> get activations;

  DurableProcessReleaseProfileDto._();

  factory DurableProcessReleaseProfileDto([
    void updates(DurableProcessReleaseProfileDtoBuilder b),
  ]) = _$DurableProcessReleaseProfileDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessReleaseProfileDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessReleaseProfileDto> get serializer =>
      _$DurableProcessReleaseProfileDtoSerializer();
}

class _$DurableProcessReleaseProfileDtoSerializer
    implements PrimitiveSerializer<DurableProcessReleaseProfileDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessReleaseProfileDto,
    _$DurableProcessReleaseProfileDto,
  ];

  @override
  final String wireName = r'DurableProcessReleaseProfileDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessReleaseProfileDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'profile_id';
    yield serializers.serialize(
      object.profileId,
      specifiedType: const FullType(String),
    );
    if (object.state != null) {
      yield r'state';
      yield serializers.serialize(
        object.state,
        specifiedType: const FullType.nullable(
          DurableProcessReleaseProfileDtoStateEnum,
        ),
      );
    }
    if (object.manifestDigest != null) {
      yield r'manifest_digest';
      yield serializers.serialize(
        object.manifestDigest,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.receiptId != null) {
      yield r'receipt_id';
      yield serializers.serialize(
        object.receiptId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'operations';
    yield serializers.serialize(
      object.operations,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'allowed_next_states';
    yield serializers.serialize(
      object.allowedNextStates,
      specifiedType: const FullType(BuiltList, [
        FullType(DurableProcessReleaseProfileDtoAllowedNextStatesEnum),
      ]),
    );
    yield r'activations';
    yield serializers.serialize(
      object.activations,
      specifiedType: const FullType(BuiltList, [
        FullType(DurableProcessActivationSummaryDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessReleaseProfileDto object, {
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
    required DurableProcessReleaseProfileDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'profile_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.profileId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      DurableProcessReleaseProfileDtoStateEnum,
                    ),
                  )
                  as DurableProcessReleaseProfileDtoStateEnum?;
          if (valueDes == null) continue;
          result.state = valueDes;
          break;
        case r'manifest_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.manifestDigest = valueDes;
          break;
        case r'receipt_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.receiptId = valueDes;
          break;
        case r'operations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.operations.replace(valueDes);
          break;
        case r'allowed_next_states':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(
                        DurableProcessReleaseProfileDtoAllowedNextStatesEnum,
                      ),
                    ]),
                  )
                  as BuiltList<
                    DurableProcessReleaseProfileDtoAllowedNextStatesEnum
                  >;
          result.allowedNextStates.replace(valueDes);
          break;
        case r'activations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(DurableProcessActivationSummaryDto),
                    ]),
                  )
                  as BuiltList<DurableProcessActivationSummaryDto>;
          result.activations.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DurableProcessReleaseProfileDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessReleaseProfileDtoBuilder();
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

class DurableProcessReleaseProfileDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DISABLED')
  static const DurableProcessReleaseProfileDtoStateEnum DISABLED =
      _$durableProcessReleaseProfileDtoStateEnum_DISABLED;
  @BuiltValueEnumConst(wireName: r'STAGED')
  static const DurableProcessReleaseProfileDtoStateEnum STAGED =
      _$durableProcessReleaseProfileDtoStateEnum_STAGED;
  @BuiltValueEnumConst(wireName: r'ENABLED')
  static const DurableProcessReleaseProfileDtoStateEnum ENABLED =
      _$durableProcessReleaseProfileDtoStateEnum_ENABLED;
  @BuiltValueEnumConst(wireName: r'SUSPENDED')
  static const DurableProcessReleaseProfileDtoStateEnum SUSPENDED =
      _$durableProcessReleaseProfileDtoStateEnum_SUSPENDED;
  @BuiltValueEnumConst(wireName: r'REVOKED')
  static const DurableProcessReleaseProfileDtoStateEnum REVOKED =
      _$durableProcessReleaseProfileDtoStateEnum_REVOKED;
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const DurableProcessReleaseProfileDtoStateEnum EXPIRED =
      _$durableProcessReleaseProfileDtoStateEnum_EXPIRED;
  @BuiltValueEnumConst(wireName: r'SUPERSEDED')
  static const DurableProcessReleaseProfileDtoStateEnum SUPERSEDED =
      _$durableProcessReleaseProfileDtoStateEnum_SUPERSEDED;

  static Serializer<DurableProcessReleaseProfileDtoStateEnum> get serializer =>
      _$durableProcessReleaseProfileDtoStateEnumSerializer;

  const DurableProcessReleaseProfileDtoStateEnum._(String name) : super(name);

  static BuiltSet<DurableProcessReleaseProfileDtoStateEnum> get values =>
      _$durableProcessReleaseProfileDtoStateEnumValues;
  static DurableProcessReleaseProfileDtoStateEnum valueOf(String name) =>
      _$durableProcessReleaseProfileDtoStateEnumValueOf(name);
}

class DurableProcessReleaseProfileDtoAllowedNextStatesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DISABLED')
  static const DurableProcessReleaseProfileDtoAllowedNextStatesEnum DISABLED =
      _$durableProcessReleaseProfileDtoAllowedNextStatesEnum_DISABLED;
  @BuiltValueEnumConst(wireName: r'STAGED')
  static const DurableProcessReleaseProfileDtoAllowedNextStatesEnum STAGED =
      _$durableProcessReleaseProfileDtoAllowedNextStatesEnum_STAGED;
  @BuiltValueEnumConst(wireName: r'ENABLED')
  static const DurableProcessReleaseProfileDtoAllowedNextStatesEnum ENABLED =
      _$durableProcessReleaseProfileDtoAllowedNextStatesEnum_ENABLED;
  @BuiltValueEnumConst(wireName: r'SUSPENDED')
  static const DurableProcessReleaseProfileDtoAllowedNextStatesEnum SUSPENDED =
      _$durableProcessReleaseProfileDtoAllowedNextStatesEnum_SUSPENDED;
  @BuiltValueEnumConst(wireName: r'REVOKED')
  static const DurableProcessReleaseProfileDtoAllowedNextStatesEnum REVOKED =
      _$durableProcessReleaseProfileDtoAllowedNextStatesEnum_REVOKED;
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const DurableProcessReleaseProfileDtoAllowedNextStatesEnum EXPIRED =
      _$durableProcessReleaseProfileDtoAllowedNextStatesEnum_EXPIRED;
  @BuiltValueEnumConst(wireName: r'SUPERSEDED')
  static const DurableProcessReleaseProfileDtoAllowedNextStatesEnum SUPERSEDED =
      _$durableProcessReleaseProfileDtoAllowedNextStatesEnum_SUPERSEDED;

  static Serializer<DurableProcessReleaseProfileDtoAllowedNextStatesEnum>
  get serializer =>
      _$durableProcessReleaseProfileDtoAllowedNextStatesEnumSerializer;

  const DurableProcessReleaseProfileDtoAllowedNextStatesEnum._(String name)
    : super(name);

  static BuiltSet<DurableProcessReleaseProfileDtoAllowedNextStatesEnum>
  get values => _$durableProcessReleaseProfileDtoAllowedNextStatesEnumValues;
  static DurableProcessReleaseProfileDtoAllowedNextStatesEnum valueOf(
    String name,
  ) => _$durableProcessReleaseProfileDtoAllowedNextStatesEnumValueOf(name);
}
