//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_licence_seat_dto.g.dart';

/// LibraryLicenceSeatDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [licenceId]
/// * [holderId]
/// * [grantedAt]
/// * [releasedAt]
@BuiltValue()
abstract class LibraryLicenceSeatDto
    implements Built<LibraryLicenceSeatDto, LibraryLicenceSeatDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'licence_id')
  String get licenceId;

  @BuiltValueField(wireName: r'holder_id')
  String get holderId;

  @BuiltValueField(wireName: r'granted_at')
  DateTime get grantedAt;

  @BuiltValueField(wireName: r'released_at')
  DateTime? get releasedAt;

  LibraryLicenceSeatDto._();

  factory LibraryLicenceSeatDto([
    void updates(LibraryLicenceSeatDtoBuilder b),
  ]) = _$LibraryLicenceSeatDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryLicenceSeatDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryLicenceSeatDto> get serializer =>
      _$LibraryLicenceSeatDtoSerializer();
}

class _$LibraryLicenceSeatDtoSerializer
    implements PrimitiveSerializer<LibraryLicenceSeatDto> {
  @override
  final Iterable<Type> types = const [
    LibraryLicenceSeatDto,
    _$LibraryLicenceSeatDto,
  ];

  @override
  final String wireName = r'LibraryLicenceSeatDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryLicenceSeatDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'licence_id';
    yield serializers.serialize(
      object.licenceId,
      specifiedType: const FullType(String),
    );
    yield r'holder_id';
    yield serializers.serialize(
      object.holderId,
      specifiedType: const FullType(String),
    );
    yield r'granted_at';
    yield serializers.serialize(
      object.grantedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'released_at';
    yield object.releasedAt == null
        ? null
        : serializers.serialize(
            object.releasedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryLicenceSeatDto object, {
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
    required LibraryLicenceSeatDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'licence_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.licenceId = valueDes;
          break;
        case r'holder_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.holderId = valueDes;
          break;
        case r'granted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.grantedAt = valueDes;
          break;
        case r'released_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.releasedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryLicenceSeatDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryLicenceSeatDtoBuilder();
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
