//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_bank_account_dto.g.dart';

/// CreateBankAccountDto
///
/// Properties:
/// * [accountName]
/// * [accountNumber]
/// * [bankName]
/// * [bankCode] - Branch / bank code
/// * [swiftCode]
/// * [currency]
/// * [isPrimary]
@BuiltValue()
abstract class CreateBankAccountDto
    implements Built<CreateBankAccountDto, CreateBankAccountDtoBuilder> {
  @BuiltValueField(wireName: r'account_name')
  String get accountName;

  @BuiltValueField(wireName: r'account_number')
  String get accountNumber;

  @BuiltValueField(wireName: r'bank_name')
  String get bankName;

  /// Branch / bank code
  @BuiltValueField(wireName: r'bank_code')
  String? get bankCode;

  @BuiltValueField(wireName: r'swift_code')
  String? get swiftCode;

  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'is_primary')
  bool? get isPrimary;

  CreateBankAccountDto._();

  factory CreateBankAccountDto([void updates(CreateBankAccountDtoBuilder b)]) =
      _$CreateBankAccountDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateBankAccountDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateBankAccountDto> get serializer =>
      _$CreateBankAccountDtoSerializer();
}

class _$CreateBankAccountDtoSerializer
    implements PrimitiveSerializer<CreateBankAccountDto> {
  @override
  final Iterable<Type> types = const [
    CreateBankAccountDto,
    _$CreateBankAccountDto,
  ];

  @override
  final String wireName = r'CreateBankAccountDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateBankAccountDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'account_name';
    yield serializers.serialize(
      object.accountName,
      specifiedType: const FullType(String),
    );
    yield r'account_number';
    yield serializers.serialize(
      object.accountNumber,
      specifiedType: const FullType(String),
    );
    yield r'bank_name';
    yield serializers.serialize(
      object.bankName,
      specifiedType: const FullType(String),
    );
    if (object.bankCode != null) {
      yield r'bank_code';
      yield serializers.serialize(
        object.bankCode,
        specifiedType: const FullType(String),
      );
    }
    if (object.swiftCode != null) {
      yield r'swift_code';
      yield serializers.serialize(
        object.swiftCode,
        specifiedType: const FullType(String),
      );
    }
    if (object.currency != null) {
      yield r'currency';
      yield serializers.serialize(
        object.currency,
        specifiedType: const FullType(String),
      );
    }
    if (object.isPrimary != null) {
      yield r'is_primary';
      yield serializers.serialize(
        object.isPrimary,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateBankAccountDto object, {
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
    required CreateBankAccountDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'account_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accountName = valueDes;
          break;
        case r'account_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accountNumber = valueDes;
          break;
        case r'bank_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.bankName = valueDes;
          break;
        case r'bank_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.bankCode = valueDes;
          break;
        case r'swift_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.swiftCode = valueDes;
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
        case r'is_primary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isPrimary = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateBankAccountDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateBankAccountDtoBuilder();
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
