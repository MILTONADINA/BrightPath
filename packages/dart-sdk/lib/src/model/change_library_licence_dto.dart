//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'change_library_licence_dto.g.dart';

/// ChangeLibraryLicenceDto
///
/// Properties:
/// * [intentId] - Client intent ID (FR-003); a retry reuses this value
/// * [expectedVersion] - Licence version the caller last read
/// * [concurrencyLimit]
/// * [expiresAt] - New expiry instant (ISO 8601)
@BuiltValue()
abstract class ChangeLibraryLicenceDto
    implements Built<ChangeLibraryLicenceDto, ChangeLibraryLicenceDtoBuilder> {
  /// Client intent ID (FR-003); a retry reuses this value
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Licence version the caller last read
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'concurrency_limit')
  num? get concurrencyLimit;

  /// New expiry instant (ISO 8601)
  @BuiltValueField(wireName: r'expires_at')
  String? get expiresAt;

  ChangeLibraryLicenceDto._();

  factory ChangeLibraryLicenceDto([
    void updates(ChangeLibraryLicenceDtoBuilder b),
  ]) = _$ChangeLibraryLicenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ChangeLibraryLicenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ChangeLibraryLicenceDto> get serializer =>
      _$ChangeLibraryLicenceDtoSerializer();
}

class _$ChangeLibraryLicenceDtoSerializer
    implements PrimitiveSerializer<ChangeLibraryLicenceDto> {
  @override
  final Iterable<Type> types = const [
    ChangeLibraryLicenceDto,
    _$ChangeLibraryLicenceDto,
  ];

  @override
  final String wireName = r'ChangeLibraryLicenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ChangeLibraryLicenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    if (object.concurrencyLimit != null) {
      yield r'concurrency_limit';
      yield serializers.serialize(
        object.concurrencyLimit,
        specifiedType: const FullType(num),
      );
    }
    if (object.expiresAt != null) {
      yield r'expires_at';
      yield serializers.serialize(
        object.expiresAt,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ChangeLibraryLicenceDto object, {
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
    required ChangeLibraryLicenceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'concurrency_limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.concurrencyLimit = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ChangeLibraryLicenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ChangeLibraryLicenceDtoBuilder();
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
