//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_fine_obligation_read_dto.g.dart';

/// LibraryFineObligationReadDto
///
/// Properties:
/// * [id]
/// * [fineId]
/// * [sourceKind]
/// * [sourceId]
/// * [amount] - Exact decimal string
/// * [currency]
/// * [policyVersionId]
/// * [policyVersion]
/// * [fineStatus]
/// * [remainingHeadroom] - Policy cap per source minus every unreleased fine on the same source, in this currency
/// * [createdAt]
@BuiltValue()
abstract class LibraryFineObligationReadDto
    implements
        Built<
          LibraryFineObligationReadDto,
          LibraryFineObligationReadDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'fine_id')
  String get fineId;

  @BuiltValueField(wireName: r'source_kind')
  LibraryFineObligationReadDtoSourceKindEnum get sourceKind;
  // enum sourceKindEnum {  loan,  loss,  };

  @BuiltValueField(wireName: r'source_id')
  String get sourceId;

  /// Exact decimal string
  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  @BuiltValueField(wireName: r'policy_version')
  num get policyVersion;

  @BuiltValueField(wireName: r'fine_status')
  String? get fineStatus;

  /// Policy cap per source minus every unreleased fine on the same source, in this currency
  @BuiltValueField(wireName: r'remaining_headroom')
  String get remainingHeadroom;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LibraryFineObligationReadDto._();

  factory LibraryFineObligationReadDto([
    void updates(LibraryFineObligationReadDtoBuilder b),
  ]) = _$LibraryFineObligationReadDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryFineObligationReadDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryFineObligationReadDto> get serializer =>
      _$LibraryFineObligationReadDtoSerializer();
}

class _$LibraryFineObligationReadDtoSerializer
    implements PrimitiveSerializer<LibraryFineObligationReadDto> {
  @override
  final Iterable<Type> types = const [
    LibraryFineObligationReadDto,
    _$LibraryFineObligationReadDto,
  ];

  @override
  final String wireName = r'LibraryFineObligationReadDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryFineObligationReadDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'fine_id';
    yield serializers.serialize(
      object.fineId,
      specifiedType: const FullType(String),
    );
    yield r'source_kind';
    yield serializers.serialize(
      object.sourceKind,
      specifiedType: const FullType(LibraryFineObligationReadDtoSourceKindEnum),
    );
    yield r'source_id';
    yield serializers.serialize(
      object.sourceId,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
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
    yield r'policy_version';
    yield serializers.serialize(
      object.policyVersion,
      specifiedType: const FullType(num),
    );
    yield r'fine_status';
    yield object.fineStatus == null
        ? null
        : serializers.serialize(
            object.fineStatus,
            specifiedType: const FullType.nullable(String),
          );
    yield r'remaining_headroom';
    yield serializers.serialize(
      object.remainingHeadroom,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryFineObligationReadDto object, {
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
    required LibraryFineObligationReadDtoBuilder result,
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
        case r'fine_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fineId = valueDes;
          break;
        case r'source_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LibraryFineObligationReadDtoSourceKindEnum,
                    ),
                  )
                  as LibraryFineObligationReadDtoSourceKindEnum;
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
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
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
        case r'policy_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.policyVersion = valueDes;
          break;
        case r'fine_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.fineStatus = valueDes;
          break;
        case r'remaining_headroom':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.remainingHeadroom = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryFineObligationReadDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryFineObligationReadDtoBuilder();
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

class LibraryFineObligationReadDtoSourceKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'loan')
  static const LibraryFineObligationReadDtoSourceKindEnum loan =
      _$libraryFineObligationReadDtoSourceKindEnum_loan;
  @BuiltValueEnumConst(wireName: r'loss')
  static const LibraryFineObligationReadDtoSourceKindEnum loss =
      _$libraryFineObligationReadDtoSourceKindEnum_loss;

  static Serializer<LibraryFineObligationReadDtoSourceKindEnum>
  get serializer => _$libraryFineObligationReadDtoSourceKindEnumSerializer;

  const LibraryFineObligationReadDtoSourceKindEnum._(String name) : super(name);

  static BuiltSet<LibraryFineObligationReadDtoSourceKindEnum> get values =>
      _$libraryFineObligationReadDtoSourceKindEnumValues;
  static LibraryFineObligationReadDtoSourceKindEnum valueOf(String name) =>
      _$libraryFineObligationReadDtoSourceKindEnumValueOf(name);
}
