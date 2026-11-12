//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_reserve_file_dto.g.dart';

/// DurableProcessReserveFileDto
///
/// Properties:
/// * [purpose] - Declared purpose; binds size and type policy
/// * [scopeRef] - School (organization) the object is reserved in
/// * [expectedBytes] - Exact byte length the client will transfer
/// * [contentType] - Declared content type
/// * [checksum] - Lower-case hex SHA-256 of the exact bytes
/// * [intentId] - Client intent id; a replay returns the same reservation
@BuiltValue()
abstract class DurableProcessReserveFileDto
    implements
        Built<
          DurableProcessReserveFileDto,
          DurableProcessReserveFileDtoBuilder
        > {
  /// Declared purpose; binds size and type policy
  @BuiltValueField(wireName: r'purpose')
  DurableProcessReserveFileDtoPurposeEnum get purpose;
  // enum purposeEnum {  avatar,  document,  assignment,  chat_attachment,  };

  /// School (organization) the object is reserved in
  @BuiltValueField(wireName: r'scope_ref')
  String get scopeRef;

  /// Exact byte length the client will transfer
  @BuiltValueField(wireName: r'expected_bytes')
  num get expectedBytes;

  /// Declared content type
  @BuiltValueField(wireName: r'content_type')
  String get contentType;

  /// Lower-case hex SHA-256 of the exact bytes
  @BuiltValueField(wireName: r'checksum')
  String get checksum;

  /// Client intent id; a replay returns the same reservation
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  DurableProcessReserveFileDto._();

  factory DurableProcessReserveFileDto([
    void updates(DurableProcessReserveFileDtoBuilder b),
  ]) = _$DurableProcessReserveFileDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessReserveFileDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessReserveFileDto> get serializer =>
      _$DurableProcessReserveFileDtoSerializer();
}

class _$DurableProcessReserveFileDtoSerializer
    implements PrimitiveSerializer<DurableProcessReserveFileDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessReserveFileDto,
    _$DurableProcessReserveFileDto,
  ];

  @override
  final String wireName = r'DurableProcessReserveFileDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessReserveFileDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(DurableProcessReserveFileDtoPurposeEnum),
    );
    yield r'scope_ref';
    yield serializers.serialize(
      object.scopeRef,
      specifiedType: const FullType(String),
    );
    yield r'expected_bytes';
    yield serializers.serialize(
      object.expectedBytes,
      specifiedType: const FullType(num),
    );
    yield r'content_type';
    yield serializers.serialize(
      object.contentType,
      specifiedType: const FullType(String),
    );
    yield r'checksum';
    yield serializers.serialize(
      object.checksum,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessReserveFileDto object, {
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
    required DurableProcessReserveFileDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'purpose':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              DurableProcessReserveFileDtoPurposeEnum,
            ),
          ) as DurableProcessReserveFileDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'scope_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.scopeRef = valueDes;
          break;
        case r'expected_bytes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.expectedBytes = valueDes;
          break;
        case r'content_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.contentType = valueDes;
          break;
        case r'checksum':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.checksum = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DurableProcessReserveFileDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessReserveFileDtoBuilder();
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

class DurableProcessReserveFileDtoPurposeEnum extends EnumClass {
  /// Declared purpose; binds size and type policy
  @BuiltValueEnumConst(wireName: r'avatar')
  static const DurableProcessReserveFileDtoPurposeEnum avatar =
      _$durableProcessReserveFileDtoPurposeEnum_avatar;

  /// Declared purpose; binds size and type policy
  @BuiltValueEnumConst(wireName: r'document')
  static const DurableProcessReserveFileDtoPurposeEnum document =
      _$durableProcessReserveFileDtoPurposeEnum_document;

  /// Declared purpose; binds size and type policy
  @BuiltValueEnumConst(wireName: r'assignment')
  static const DurableProcessReserveFileDtoPurposeEnum assignment =
      _$durableProcessReserveFileDtoPurposeEnum_assignment;

  /// Declared purpose; binds size and type policy
  @BuiltValueEnumConst(wireName: r'chat_attachment')
  static const DurableProcessReserveFileDtoPurposeEnum chatAttachment =
      _$durableProcessReserveFileDtoPurposeEnum_chatAttachment;

  static Serializer<DurableProcessReserveFileDtoPurposeEnum> get serializer =>
      _$durableProcessReserveFileDtoPurposeEnumSerializer;

  const DurableProcessReserveFileDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<DurableProcessReserveFileDtoPurposeEnum> get values =>
      _$durableProcessReserveFileDtoPurposeEnumValues;
  static DurableProcessReserveFileDtoPurposeEnum valueOf(String name) =>
      _$durableProcessReserveFileDtoPurposeEnumValueOf(name);
}
