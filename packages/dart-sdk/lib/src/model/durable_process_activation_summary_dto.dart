//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_activation_summary_dto.g.dart';

/// DurableProcessActivationSummaryDto
///
/// Properties:
/// * [manifestDigest]
/// * [state]
/// * [manifestSequence] - Decimal string (bigint)
/// * [receiptId]
/// * [allowedNextStates]
/// * [updatedAt]
@BuiltValue()
abstract class DurableProcessActivationSummaryDto
    implements
        Built<
          DurableProcessActivationSummaryDto,
          DurableProcessActivationSummaryDtoBuilder
        > {
  @BuiltValueField(wireName: r'manifest_digest')
  String get manifestDigest;

  @BuiltValueField(wireName: r'state')
  DurableProcessActivationSummaryDtoStateEnum get state;
  // enum stateEnum {  DISABLED,  STAGED,  ENABLED,  SUSPENDED,  REVOKED,  EXPIRED,  SUPERSEDED,  };

  /// Decimal string (bigint)
  @BuiltValueField(wireName: r'manifest_sequence')
  String get manifestSequence;

  @BuiltValueField(wireName: r'receipt_id')
  String get receiptId;

  @BuiltValueField(wireName: r'allowed_next_states')
  BuiltList<DurableProcessActivationSummaryDtoAllowedNextStatesEnum>
  get allowedNextStates;
  // enum allowedNextStatesEnum {  DISABLED,  STAGED,  ENABLED,  SUSPENDED,  REVOKED,  EXPIRED,  SUPERSEDED,  };

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  DurableProcessActivationSummaryDto._();

  factory DurableProcessActivationSummaryDto([
    void updates(DurableProcessActivationSummaryDtoBuilder b),
  ]) = _$DurableProcessActivationSummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessActivationSummaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessActivationSummaryDto> get serializer =>
      _$DurableProcessActivationSummaryDtoSerializer();
}

class _$DurableProcessActivationSummaryDtoSerializer
    implements PrimitiveSerializer<DurableProcessActivationSummaryDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessActivationSummaryDto,
    _$DurableProcessActivationSummaryDto,
  ];

  @override
  final String wireName = r'DurableProcessActivationSummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessActivationSummaryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'manifest_digest';
    yield serializers.serialize(
      object.manifestDigest,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        DurableProcessActivationSummaryDtoStateEnum,
      ),
    );
    yield r'manifest_sequence';
    yield serializers.serialize(
      object.manifestSequence,
      specifiedType: const FullType(String),
    );
    yield r'receipt_id';
    yield serializers.serialize(
      object.receiptId,
      specifiedType: const FullType(String),
    );
    yield r'allowed_next_states';
    yield serializers.serialize(
      object.allowedNextStates,
      specifiedType: const FullType(BuiltList, [
        FullType(DurableProcessActivationSummaryDtoAllowedNextStatesEnum),
      ]),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessActivationSummaryDto object, {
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
    required DurableProcessActivationSummaryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'manifest_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.manifestDigest = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DurableProcessActivationSummaryDtoStateEnum,
                    ),
                  )
                  as DurableProcessActivationSummaryDtoStateEnum;
          result.state = valueDes;
          break;
        case r'manifest_sequence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.manifestSequence = valueDes;
          break;
        case r'receipt_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptId = valueDes;
          break;
        case r'allowed_next_states':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(
                        DurableProcessActivationSummaryDtoAllowedNextStatesEnum,
                      ),
                    ]),
                  )
                  as BuiltList<
                    DurableProcessActivationSummaryDtoAllowedNextStatesEnum
                  >;
          result.allowedNextStates.replace(valueDes);
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DurableProcessActivationSummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessActivationSummaryDtoBuilder();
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

class DurableProcessActivationSummaryDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DISABLED')
  static const DurableProcessActivationSummaryDtoStateEnum DISABLED =
      _$durableProcessActivationSummaryDtoStateEnum_DISABLED;
  @BuiltValueEnumConst(wireName: r'STAGED')
  static const DurableProcessActivationSummaryDtoStateEnum STAGED =
      _$durableProcessActivationSummaryDtoStateEnum_STAGED;
  @BuiltValueEnumConst(wireName: r'ENABLED')
  static const DurableProcessActivationSummaryDtoStateEnum ENABLED =
      _$durableProcessActivationSummaryDtoStateEnum_ENABLED;
  @BuiltValueEnumConst(wireName: r'SUSPENDED')
  static const DurableProcessActivationSummaryDtoStateEnum SUSPENDED =
      _$durableProcessActivationSummaryDtoStateEnum_SUSPENDED;
  @BuiltValueEnumConst(wireName: r'REVOKED')
  static const DurableProcessActivationSummaryDtoStateEnum REVOKED =
      _$durableProcessActivationSummaryDtoStateEnum_REVOKED;
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const DurableProcessActivationSummaryDtoStateEnum EXPIRED =
      _$durableProcessActivationSummaryDtoStateEnum_EXPIRED;
  @BuiltValueEnumConst(wireName: r'SUPERSEDED')
  static const DurableProcessActivationSummaryDtoStateEnum SUPERSEDED =
      _$durableProcessActivationSummaryDtoStateEnum_SUPERSEDED;

  static Serializer<DurableProcessActivationSummaryDtoStateEnum>
  get serializer => _$durableProcessActivationSummaryDtoStateEnumSerializer;

  const DurableProcessActivationSummaryDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<DurableProcessActivationSummaryDtoStateEnum> get values =>
      _$durableProcessActivationSummaryDtoStateEnumValues;
  static DurableProcessActivationSummaryDtoStateEnum valueOf(String name) =>
      _$durableProcessActivationSummaryDtoStateEnumValueOf(name);
}

class DurableProcessActivationSummaryDtoAllowedNextStatesEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DISABLED')
  static const DurableProcessActivationSummaryDtoAllowedNextStatesEnum
  DISABLED = _$durableProcessActivationSummaryDtoAllowedNextStatesEnum_DISABLED;
  @BuiltValueEnumConst(wireName: r'STAGED')
  static const DurableProcessActivationSummaryDtoAllowedNextStatesEnum STAGED =
      _$durableProcessActivationSummaryDtoAllowedNextStatesEnum_STAGED;
  @BuiltValueEnumConst(wireName: r'ENABLED')
  static const DurableProcessActivationSummaryDtoAllowedNextStatesEnum ENABLED =
      _$durableProcessActivationSummaryDtoAllowedNextStatesEnum_ENABLED;
  @BuiltValueEnumConst(wireName: r'SUSPENDED')
  static const DurableProcessActivationSummaryDtoAllowedNextStatesEnum
  SUSPENDED =
      _$durableProcessActivationSummaryDtoAllowedNextStatesEnum_SUSPENDED;
  @BuiltValueEnumConst(wireName: r'REVOKED')
  static const DurableProcessActivationSummaryDtoAllowedNextStatesEnum REVOKED =
      _$durableProcessActivationSummaryDtoAllowedNextStatesEnum_REVOKED;
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const DurableProcessActivationSummaryDtoAllowedNextStatesEnum EXPIRED =
      _$durableProcessActivationSummaryDtoAllowedNextStatesEnum_EXPIRED;
  @BuiltValueEnumConst(wireName: r'SUPERSEDED')
  static const DurableProcessActivationSummaryDtoAllowedNextStatesEnum
  SUPERSEDED =
      _$durableProcessActivationSummaryDtoAllowedNextStatesEnum_SUPERSEDED;

  static Serializer<DurableProcessActivationSummaryDtoAllowedNextStatesEnum>
  get serializer =>
      _$durableProcessActivationSummaryDtoAllowedNextStatesEnumSerializer;

  const DurableProcessActivationSummaryDtoAllowedNextStatesEnum._(String name)
    : super(name);

  static BuiltSet<DurableProcessActivationSummaryDtoAllowedNextStatesEnum>
  get values => _$durableProcessActivationSummaryDtoAllowedNextStatesEnumValues;
  static DurableProcessActivationSummaryDtoAllowedNextStatesEnum valueOf(
    String name,
  ) => _$durableProcessActivationSummaryDtoAllowedNextStatesEnumValueOf(name);
}
