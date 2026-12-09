//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_export_response_dto.g.dart';

/// FinanceAdjustmentsExportResponseDto
///
/// Properties:
/// * [id]
/// * [state]
/// * [asOf]
/// * [cohortDigest]
/// * [rowCount]
/// * [downloadExpiresAt]
/// * [disclosure]
/// * [replayed]
@BuiltValue()
abstract class FinanceAdjustmentsExportResponseDto
    implements
        Built<
          FinanceAdjustmentsExportResponseDto,
          FinanceAdjustmentsExportResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'state')
  FinanceAdjustmentsExportResponseDtoStateEnum get state;
  // enum stateEnum {  ready,  expired,  revoked,  };

  @BuiltValueField(wireName: r'as_of')
  String get asOf;

  @BuiltValueField(wireName: r'cohort_digest')
  String get cohortDigest;

  @BuiltValueField(wireName: r'row_count')
  num get rowCount;

  @BuiltValueField(wireName: r'download_expires_at')
  String get downloadExpiresAt;

  @BuiltValueField(wireName: r'disclosure')
  String get disclosure;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  FinanceAdjustmentsExportResponseDto._();

  factory FinanceAdjustmentsExportResponseDto([
    void updates(FinanceAdjustmentsExportResponseDtoBuilder b),
  ]) = _$FinanceAdjustmentsExportResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsExportResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsExportResponseDto> get serializer =>
      _$FinanceAdjustmentsExportResponseDtoSerializer();
}

class _$FinanceAdjustmentsExportResponseDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsExportResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsExportResponseDto,
    _$FinanceAdjustmentsExportResponseDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsExportResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsExportResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        FinanceAdjustmentsExportResponseDtoStateEnum,
      ),
    );
    yield r'as_of';
    yield serializers.serialize(
      object.asOf,
      specifiedType: const FullType(String),
    );
    yield r'cohort_digest';
    yield serializers.serialize(
      object.cohortDigest,
      specifiedType: const FullType(String),
    );
    yield r'row_count';
    yield serializers.serialize(
      object.rowCount,
      specifiedType: const FullType(num),
    );
    yield r'download_expires_at';
    yield serializers.serialize(
      object.downloadExpiresAt,
      specifiedType: const FullType(String),
    );
    yield r'disclosure';
    yield serializers.serialize(
      object.disclosure,
      specifiedType: const FullType(String),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsExportResponseDto object, {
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
    required FinanceAdjustmentsExportResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceAdjustmentsExportResponseDtoStateEnum,
                    ),
                  )
                  as FinanceAdjustmentsExportResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'as_of':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.asOf = valueDes;
          break;
        case r'cohort_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortDigest = valueDes;
          break;
        case r'row_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.rowCount = valueDes;
          break;
        case r'download_expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.downloadExpiresAt = valueDes;
          break;
        case r'disclosure':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.disclosure = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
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
  FinanceAdjustmentsExportResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsExportResponseDtoBuilder();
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

class FinanceAdjustmentsExportResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ready')
  static const FinanceAdjustmentsExportResponseDtoStateEnum ready =
      _$financeAdjustmentsExportResponseDtoStateEnum_ready;
  @BuiltValueEnumConst(wireName: r'expired')
  static const FinanceAdjustmentsExportResponseDtoStateEnum expired =
      _$financeAdjustmentsExportResponseDtoStateEnum_expired;
  @BuiltValueEnumConst(wireName: r'revoked')
  static const FinanceAdjustmentsExportResponseDtoStateEnum revoked =
      _$financeAdjustmentsExportResponseDtoStateEnum_revoked;

  static Serializer<FinanceAdjustmentsExportResponseDtoStateEnum>
  get serializer => _$financeAdjustmentsExportResponseDtoStateEnumSerializer;

  const FinanceAdjustmentsExportResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<FinanceAdjustmentsExportResponseDtoStateEnum> get values =>
      _$financeAdjustmentsExportResponseDtoStateEnumValues;
  static FinanceAdjustmentsExportResponseDtoStateEnum valueOf(String name) =>
      _$financeAdjustmentsExportResponseDtoStateEnumValueOf(name);
}
