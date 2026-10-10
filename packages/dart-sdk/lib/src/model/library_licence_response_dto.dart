//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_licence_response_dto.g.dart';

/// LibraryLicenceResponseDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [titleId]
/// * [entitlementRef]
/// * [concurrencyLimit]
/// * [expiresAt]
/// * [version]
@BuiltValue()
abstract class LibraryLicenceResponseDto
    implements
        Built<LibraryLicenceResponseDto, LibraryLicenceResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'title_id')
  String get titleId;

  @BuiltValueField(wireName: r'entitlement_ref')
  String get entitlementRef;

  @BuiltValueField(wireName: r'concurrency_limit')
  num get concurrencyLimit;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'version')
  num get version;

  LibraryLicenceResponseDto._();

  factory LibraryLicenceResponseDto([
    void updates(LibraryLicenceResponseDtoBuilder b),
  ]) = _$LibraryLicenceResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryLicenceResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryLicenceResponseDto> get serializer =>
      _$LibraryLicenceResponseDtoSerializer();
}

class _$LibraryLicenceResponseDtoSerializer
    implements PrimitiveSerializer<LibraryLicenceResponseDto> {
  @override
  final Iterable<Type> types = const [
    LibraryLicenceResponseDto,
    _$LibraryLicenceResponseDto,
  ];

  @override
  final String wireName = r'LibraryLicenceResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryLicenceResponseDto object, {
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
    yield r'title_id';
    yield serializers.serialize(
      object.titleId,
      specifiedType: const FullType(String),
    );
    yield r'entitlement_ref';
    yield serializers.serialize(
      object.entitlementRef,
      specifiedType: const FullType(String),
    );
    yield r'concurrency_limit';
    yield serializers.serialize(
      object.concurrencyLimit,
      specifiedType: const FullType(num),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryLicenceResponseDto object, {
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
    required LibraryLicenceResponseDtoBuilder result,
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
        case r'title_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.titleId = valueDes;
          break;
        case r'entitlement_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.entitlementRef = valueDes;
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
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryLicenceResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryLicenceResponseDtoBuilder();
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
