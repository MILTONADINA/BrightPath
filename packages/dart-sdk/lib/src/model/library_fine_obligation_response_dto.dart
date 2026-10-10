//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_fine_obligation_response_dto.g.dart';

/// LibraryFineObligationResponseDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [sourceKind]
/// * [sourceId]
/// * [borrowerType]
/// * [borrowerId]
/// * [amount] - Exact decimal in the stated currency; never a JSON number
/// * [amountMinor] - Exact integer minor units of `currency`
/// * [currency]
/// * [policyVersion]
/// * [ledgerRef] - Finance ledger entry that carries the balance
/// * [state]
/// * [assessedAt]
@BuiltValue()
abstract class LibraryFineObligationResponseDto
    implements
        Built<
          LibraryFineObligationResponseDto,
          LibraryFineObligationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'source_kind')
  LibraryFineObligationResponseDtoSourceKindEnum get sourceKind;
  // enum sourceKindEnum {  LOAN,  LOSS,  };

  @BuiltValueField(wireName: r'source_id')
  String get sourceId;

  @BuiltValueField(wireName: r'borrower_type')
  LibraryFineObligationResponseDtoBorrowerTypeEnum get borrowerType;
  // enum borrowerTypeEnum {  student,  staff,  };

  @BuiltValueField(wireName: r'borrower_id')
  String get borrowerId;

  /// Exact decimal in the stated currency; never a JSON number
  @BuiltValueField(wireName: r'amount')
  String get amount;

  /// Exact integer minor units of `currency`
  @BuiltValueField(wireName: r'amount_minor')
  num get amountMinor;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'policy_version')
  String get policyVersion;

  /// Finance ledger entry that carries the balance
  @BuiltValueField(wireName: r'ledger_ref')
  String get ledgerRef;

  @BuiltValueField(wireName: r'state')
  LibraryFineObligationResponseDtoStateEnum get state;
  // enum stateEnum {  ASSESSED,  DISPUTED,  REVERSED,  };

  @BuiltValueField(wireName: r'assessed_at')
  DateTime get assessedAt;

  LibraryFineObligationResponseDto._();

  factory LibraryFineObligationResponseDto([
    void updates(LibraryFineObligationResponseDtoBuilder b),
  ]) = _$LibraryFineObligationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryFineObligationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryFineObligationResponseDto> get serializer =>
      _$LibraryFineObligationResponseDtoSerializer();
}

class _$LibraryFineObligationResponseDtoSerializer
    implements PrimitiveSerializer<LibraryFineObligationResponseDto> {
  @override
  final Iterable<Type> types = const [
    LibraryFineObligationResponseDto,
    _$LibraryFineObligationResponseDto,
  ];

  @override
  final String wireName = r'LibraryFineObligationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryFineObligationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'source_kind';
    yield serializers.serialize(
      object.sourceKind,
      specifiedType: const FullType(
        LibraryFineObligationResponseDtoSourceKindEnum,
      ),
    );
    yield r'source_id';
    yield serializers.serialize(
      object.sourceId,
      specifiedType: const FullType(String),
    );
    yield r'borrower_type';
    yield serializers.serialize(
      object.borrowerType,
      specifiedType: const FullType(
        LibraryFineObligationResponseDtoBorrowerTypeEnum,
      ),
    );
    yield r'borrower_id';
    yield serializers.serialize(
      object.borrowerId,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'amount_minor';
    yield serializers.serialize(
      object.amountMinor,
      specifiedType: const FullType(num),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'policy_version';
    yield serializers.serialize(
      object.policyVersion,
      specifiedType: const FullType(String),
    );
    yield r'ledger_ref';
    yield serializers.serialize(
      object.ledgerRef,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(LibraryFineObligationResponseDtoStateEnum),
    );
    yield r'assessed_at';
    yield serializers.serialize(
      object.assessedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryFineObligationResponseDto object, {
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
    required LibraryFineObligationResponseDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'source_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LibraryFineObligationResponseDtoSourceKindEnum,
                    ),
                  )
                  as LibraryFineObligationResponseDtoSourceKindEnum;
          result.sourceKind = valueDes;
          break;
        case r'source_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceId = valueDes;
          break;
        case r'borrower_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LibraryFineObligationResponseDtoBorrowerTypeEnum,
                    ),
                  )
                  as LibraryFineObligationResponseDtoBorrowerTypeEnum;
          result.borrowerType = valueDes;
          break;
        case r'borrower_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.borrowerId = valueDes;
          break;
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'amount_minor':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.amountMinor = valueDes;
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
        case r'policy_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyVersion = valueDes;
          break;
        case r'ledger_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ledgerRef = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LibraryFineObligationResponseDtoStateEnum,
                    ),
                  )
                  as LibraryFineObligationResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'assessed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.assessedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryFineObligationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryFineObligationResponseDtoBuilder();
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

class LibraryFineObligationResponseDtoSourceKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LOAN')
  static const LibraryFineObligationResponseDtoSourceKindEnum LOAN =
      _$libraryFineObligationResponseDtoSourceKindEnum_LOAN;
  @BuiltValueEnumConst(wireName: r'LOSS')
  static const LibraryFineObligationResponseDtoSourceKindEnum LOSS =
      _$libraryFineObligationResponseDtoSourceKindEnum_LOSS;

  static Serializer<LibraryFineObligationResponseDtoSourceKindEnum>
  get serializer => _$libraryFineObligationResponseDtoSourceKindEnumSerializer;

  const LibraryFineObligationResponseDtoSourceKindEnum._(String name)
    : super(name);

  static BuiltSet<LibraryFineObligationResponseDtoSourceKindEnum> get values =>
      _$libraryFineObligationResponseDtoSourceKindEnumValues;
  static LibraryFineObligationResponseDtoSourceKindEnum valueOf(String name) =>
      _$libraryFineObligationResponseDtoSourceKindEnumValueOf(name);
}

class LibraryFineObligationResponseDtoBorrowerTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'student')
  static const LibraryFineObligationResponseDtoBorrowerTypeEnum student =
      _$libraryFineObligationResponseDtoBorrowerTypeEnum_student;
  @BuiltValueEnumConst(wireName: r'staff')
  static const LibraryFineObligationResponseDtoBorrowerTypeEnum staff =
      _$libraryFineObligationResponseDtoBorrowerTypeEnum_staff;

  static Serializer<LibraryFineObligationResponseDtoBorrowerTypeEnum>
  get serializer =>
      _$libraryFineObligationResponseDtoBorrowerTypeEnumSerializer;

  const LibraryFineObligationResponseDtoBorrowerTypeEnum._(String name)
    : super(name);

  static BuiltSet<LibraryFineObligationResponseDtoBorrowerTypeEnum>
  get values => _$libraryFineObligationResponseDtoBorrowerTypeEnumValues;
  static LibraryFineObligationResponseDtoBorrowerTypeEnum valueOf(
    String name,
  ) => _$libraryFineObligationResponseDtoBorrowerTypeEnumValueOf(name);
}

class LibraryFineObligationResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ASSESSED')
  static const LibraryFineObligationResponseDtoStateEnum ASSESSED =
      _$libraryFineObligationResponseDtoStateEnum_ASSESSED;
  @BuiltValueEnumConst(wireName: r'DISPUTED')
  static const LibraryFineObligationResponseDtoStateEnum DISPUTED =
      _$libraryFineObligationResponseDtoStateEnum_DISPUTED;
  @BuiltValueEnumConst(wireName: r'REVERSED')
  static const LibraryFineObligationResponseDtoStateEnum REVERSED =
      _$libraryFineObligationResponseDtoStateEnum_REVERSED;

  static Serializer<LibraryFineObligationResponseDtoStateEnum> get serializer =>
      _$libraryFineObligationResponseDtoStateEnumSerializer;

  const LibraryFineObligationResponseDtoStateEnum._(String name) : super(name);

  static BuiltSet<LibraryFineObligationResponseDtoStateEnum> get values =>
      _$libraryFineObligationResponseDtoStateEnumValues;
  static LibraryFineObligationResponseDtoStateEnum valueOf(String name) =>
      _$libraryFineObligationResponseDtoStateEnumValueOf(name);
}
