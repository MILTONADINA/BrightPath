//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_fine_obligation_dto.g.dart';

/// LibraryFineObligationDto
///
/// Properties:
/// * [amountMinor] - Exact integer minor units (two decimal places, as the finance ledger); a string, never a JSON number
/// * [currency] - ISO 4217 currency; one currency per amount
/// * [policyVersionId] - Approved fine policy version the amount is bound to
@BuiltValue()
abstract class LibraryFineObligationDto
    implements
        Built<LibraryFineObligationDto, LibraryFineObligationDtoBuilder> {
  /// Exact integer minor units (two decimal places, as the finance ledger); a string, never a JSON number
  @BuiltValueField(wireName: r'amount_minor')
  String get amountMinor;

  /// ISO 4217 currency; one currency per amount
  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Approved fine policy version the amount is bound to
  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  LibraryFineObligationDto._();

  factory LibraryFineObligationDto([
    void updates(LibraryFineObligationDtoBuilder b),
  ]) = _$LibraryFineObligationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryFineObligationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryFineObligationDto> get serializer =>
      _$LibraryFineObligationDtoSerializer();
}

class _$LibraryFineObligationDtoSerializer
    implements PrimitiveSerializer<LibraryFineObligationDto> {
  @override
  final Iterable<Type> types = const [
    LibraryFineObligationDto,
    _$LibraryFineObligationDto,
  ];

  @override
  final String wireName = r'LibraryFineObligationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryFineObligationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'amount_minor';
    yield serializers.serialize(
      object.amountMinor,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'policy_version_id';
    yield serializers.serialize(
      object.policyVersionId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryFineObligationDto object, {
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
    required LibraryFineObligationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'amount_minor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
        case r'policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyVersionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryFineObligationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryFineObligationDtoBuilder();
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
