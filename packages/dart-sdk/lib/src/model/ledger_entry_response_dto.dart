//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ledger_entry_response_dto.g.dart';

/// LedgerEntryResponseDto
///
/// Properties:
/// * [staffId]
/// * [leaveType]
/// * [entryType]
/// * [days]
/// * [replayed]
@BuiltValue()
abstract class LedgerEntryResponseDto
    implements Built<LedgerEntryResponseDto, LedgerEntryResponseDtoBuilder> {
  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'leave_type')
  String get leaveType;

  @BuiltValueField(wireName: r'entry_type')
  LedgerEntryResponseDtoEntryTypeEnum get entryType;
  // enum entryTypeEnum {  ACCRUAL,  ADJUSTMENT,  EXPIRY,  };

  @BuiltValueField(wireName: r'days')
  String get days;

  @BuiltValueField(wireName: r'replayed')
  bool? get replayed;

  LedgerEntryResponseDto._();

  factory LedgerEntryResponseDto([
    void updates(LedgerEntryResponseDtoBuilder b),
  ]) = _$LedgerEntryResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LedgerEntryResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LedgerEntryResponseDto> get serializer =>
      _$LedgerEntryResponseDtoSerializer();
}

class _$LedgerEntryResponseDtoSerializer
    implements PrimitiveSerializer<LedgerEntryResponseDto> {
  @override
  final Iterable<Type> types = const [
    LedgerEntryResponseDto,
    _$LedgerEntryResponseDto,
  ];

  @override
  final String wireName = r'LedgerEntryResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LedgerEntryResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'leave_type';
    yield serializers.serialize(
      object.leaveType,
      specifiedType: const FullType(String),
    );
    yield r'entry_type';
    yield serializers.serialize(
      object.entryType,
      specifiedType: const FullType(LedgerEntryResponseDtoEntryTypeEnum),
    );
    yield r'days';
    yield serializers.serialize(
      object.days,
      specifiedType: const FullType(String),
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
    LedgerEntryResponseDto object, {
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
    required LedgerEntryResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'staff_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.staffId = valueDes;
          break;
        case r'leave_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.leaveType = valueDes;
          break;
        case r'entry_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LedgerEntryResponseDtoEntryTypeEnum),
          ) as LedgerEntryResponseDtoEntryTypeEnum;
          result.entryType = valueDes;
          break;
        case r'days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.days = valueDes;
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
  LedgerEntryResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LedgerEntryResponseDtoBuilder();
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

class LedgerEntryResponseDtoEntryTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACCRUAL')
  static const LedgerEntryResponseDtoEntryTypeEnum ACCRUAL =
      _$ledgerEntryResponseDtoEntryTypeEnum_ACCRUAL;
  @BuiltValueEnumConst(wireName: r'ADJUSTMENT')
  static const LedgerEntryResponseDtoEntryTypeEnum ADJUSTMENT =
      _$ledgerEntryResponseDtoEntryTypeEnum_ADJUSTMENT;
  @BuiltValueEnumConst(wireName: r'EXPIRY')
  static const LedgerEntryResponseDtoEntryTypeEnum EXPIRY =
      _$ledgerEntryResponseDtoEntryTypeEnum_EXPIRY;

  static Serializer<LedgerEntryResponseDtoEntryTypeEnum> get serializer =>
      _$ledgerEntryResponseDtoEntryTypeEnumSerializer;

  const LedgerEntryResponseDtoEntryTypeEnum._(String name) : super(name);

  static BuiltSet<LedgerEntryResponseDtoEntryTypeEnum> get values =>
      _$ledgerEntryResponseDtoEntryTypeEnumValues;
  static LedgerEntryResponseDtoEntryTypeEnum valueOf(String name) =>
      _$ledgerEntryResponseDtoEntryTypeEnumValueOf(name);
}
