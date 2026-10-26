//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_borrower_identity_response_dto.g.dart';

/// LibraryBorrowerIdentityResponseDto
///
/// Properties:
/// * [id]
/// * [type]
/// * [name]
/// * [identifier]
/// * [email]
/// * [phone]
@BuiltValue()
abstract class LibraryBorrowerIdentityResponseDto
    implements
        Built<
          LibraryBorrowerIdentityResponseDto,
          LibraryBorrowerIdentityResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'type')
  LibraryBorrowerIdentityResponseDtoTypeEnum get type;
  // enum typeEnum {  student,  staff,  };

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'identifier')
  String get identifier;

  @BuiltValueField(wireName: r'email')
  String? get email;

  @BuiltValueField(wireName: r'phone')
  String? get phone;

  LibraryBorrowerIdentityResponseDto._();

  factory LibraryBorrowerIdentityResponseDto([
    void updates(LibraryBorrowerIdentityResponseDtoBuilder b),
  ]) = _$LibraryBorrowerIdentityResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryBorrowerIdentityResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryBorrowerIdentityResponseDto> get serializer =>
      _$LibraryBorrowerIdentityResponseDtoSerializer();
}

class _$LibraryBorrowerIdentityResponseDtoSerializer
    implements PrimitiveSerializer<LibraryBorrowerIdentityResponseDto> {
  @override
  final Iterable<Type> types = const [
    LibraryBorrowerIdentityResponseDto,
    _$LibraryBorrowerIdentityResponseDto,
  ];

  @override
  final String wireName = r'LibraryBorrowerIdentityResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryBorrowerIdentityResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(LibraryBorrowerIdentityResponseDtoTypeEnum),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'identifier';
    yield serializers.serialize(
      object.identifier,
      specifiedType: const FullType(String),
    );
    yield r'email';
    yield object.email == null
        ? null
        : serializers.serialize(
            object.email,
            specifiedType: const FullType.nullable(String),
          );
    yield r'phone';
    yield object.phone == null
        ? null
        : serializers.serialize(
            object.phone,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryBorrowerIdentityResponseDto object, {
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
    required LibraryBorrowerIdentityResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              LibraryBorrowerIdentityResponseDtoTypeEnum,
            ),
          ) as LibraryBorrowerIdentityResponseDtoTypeEnum;
          result.type = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'identifier':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.identifier = valueDes;
          break;
        case r'email':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.email = valueDes;
          break;
        case r'phone':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.phone = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryBorrowerIdentityResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryBorrowerIdentityResponseDtoBuilder();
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

class LibraryBorrowerIdentityResponseDtoTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'student')
  static const LibraryBorrowerIdentityResponseDtoTypeEnum student =
      _$libraryBorrowerIdentityResponseDtoTypeEnum_student;
  @BuiltValueEnumConst(wireName: r'staff')
  static const LibraryBorrowerIdentityResponseDtoTypeEnum staff =
      _$libraryBorrowerIdentityResponseDtoTypeEnum_staff;

  static Serializer<LibraryBorrowerIdentityResponseDtoTypeEnum>
  get serializer => _$libraryBorrowerIdentityResponseDtoTypeEnumSerializer;

  const LibraryBorrowerIdentityResponseDtoTypeEnum._(String name) : super(name);

  static BuiltSet<LibraryBorrowerIdentityResponseDtoTypeEnum> get values =>
      _$libraryBorrowerIdentityResponseDtoTypeEnumValues;
  static LibraryBorrowerIdentityResponseDtoTypeEnum valueOf(String name) =>
      _$libraryBorrowerIdentityResponseDtoTypeEnumValueOf(name);
}
