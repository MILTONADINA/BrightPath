//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'credit_note_application_response_dto.g.dart';

/// CreditNoteApplicationResponseDto
///
/// Properties:
/// * [success]
/// * [applicationId]
/// * [newBalance]
/// * [currency] - Canonical ISO-4217 currency of newBalance
/// * [creditNoteStatus]
/// * [replayed]
@BuiltValue()
abstract class CreditNoteApplicationResponseDto
    implements
        Built<
          CreditNoteApplicationResponseDto,
          CreditNoteApplicationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'applicationId')
  String get applicationId;

  @BuiltValueField(wireName: r'newBalance')
  String get newBalance;

  /// Canonical ISO-4217 currency of newBalance
  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'creditNoteStatus')
  CreditNoteApplicationResponseDtoCreditNoteStatusEnum get creditNoteStatus;
  // enum creditNoteStatusEnum {  active,  used,  };

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  CreditNoteApplicationResponseDto._();

  factory CreditNoteApplicationResponseDto([
    void updates(CreditNoteApplicationResponseDtoBuilder b),
  ]) = _$CreditNoteApplicationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreditNoteApplicationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreditNoteApplicationResponseDto> get serializer =>
      _$CreditNoteApplicationResponseDtoSerializer();
}

class _$CreditNoteApplicationResponseDtoSerializer
    implements PrimitiveSerializer<CreditNoteApplicationResponseDto> {
  @override
  final Iterable<Type> types = const [
    CreditNoteApplicationResponseDto,
    _$CreditNoteApplicationResponseDto,
  ];

  @override
  final String wireName = r'CreditNoteApplicationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreditNoteApplicationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'applicationId';
    yield serializers.serialize(
      object.applicationId,
      specifiedType: const FullType(String),
    );
    yield r'newBalance';
    yield serializers.serialize(
      object.newBalance,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'creditNoteStatus';
    yield serializers.serialize(
      object.creditNoteStatus,
      specifiedType: const FullType(
        CreditNoteApplicationResponseDtoCreditNoteStatusEnum,
      ),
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
    CreditNoteApplicationResponseDto object, {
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
    required CreditNoteApplicationResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'applicationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicationId = valueDes;
          break;
        case r'newBalance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.newBalance = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'creditNoteStatus':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreditNoteApplicationResponseDtoCreditNoteStatusEnum,
                    ),
                  )
                  as CreditNoteApplicationResponseDtoCreditNoteStatusEnum;
          result.creditNoteStatus = valueDes;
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
  CreditNoteApplicationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreditNoteApplicationResponseDtoBuilder();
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

class CreditNoteApplicationResponseDtoCreditNoteStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'active')
  static const CreditNoteApplicationResponseDtoCreditNoteStatusEnum active =
      _$creditNoteApplicationResponseDtoCreditNoteStatusEnum_active;
  @BuiltValueEnumConst(wireName: r'used')
  static const CreditNoteApplicationResponseDtoCreditNoteStatusEnum used =
      _$creditNoteApplicationResponseDtoCreditNoteStatusEnum_used;

  static Serializer<CreditNoteApplicationResponseDtoCreditNoteStatusEnum>
  get serializer =>
      _$creditNoteApplicationResponseDtoCreditNoteStatusEnumSerializer;

  const CreditNoteApplicationResponseDtoCreditNoteStatusEnum._(String name)
    : super(name);

  static BuiltSet<CreditNoteApplicationResponseDtoCreditNoteStatusEnum>
  get values => _$creditNoteApplicationResponseDtoCreditNoteStatusEnumValues;
  static CreditNoteApplicationResponseDtoCreditNoteStatusEnum valueOf(
    String name,
  ) => _$creditNoteApplicationResponseDtoCreditNoteStatusEnumValueOf(name);
}
