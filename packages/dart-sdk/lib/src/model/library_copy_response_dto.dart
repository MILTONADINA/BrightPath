//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_copy_response_dto.g.dart';

/// LibraryCopyResponseDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [titleId]
/// * [copyIdentifier]
/// * [condition]
/// * [shelfLocation]
/// * [custodyState]
/// * [version] - Custody compare-and-set version
/// * [retiredAt]
/// * [createdAt]
@BuiltValue()
abstract class LibraryCopyResponseDto
    implements Built<LibraryCopyResponseDto, LibraryCopyResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'title_id')
  String get titleId;

  @BuiltValueField(wireName: r'copy_identifier')
  String get copyIdentifier;

  @BuiltValueField(wireName: r'condition')
  String get condition;

  @BuiltValueField(wireName: r'shelf_location')
  String? get shelfLocation;

  @BuiltValueField(wireName: r'custody_state')
  LibraryCopyResponseDtoCustodyStateEnum get custodyState;
  // enum custodyStateEnum {  AVAILABLE,  RESERVED,  ON_LOAN,  LOST,  RETIRED,  };

  /// Custody compare-and-set version
  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'retired_at')
  DateTime? get retiredAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LibraryCopyResponseDto._();

  factory LibraryCopyResponseDto([
    void updates(LibraryCopyResponseDtoBuilder b),
  ]) = _$LibraryCopyResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryCopyResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryCopyResponseDto> get serializer =>
      _$LibraryCopyResponseDtoSerializer();
}

class _$LibraryCopyResponseDtoSerializer
    implements PrimitiveSerializer<LibraryCopyResponseDto> {
  @override
  final Iterable<Type> types = const [
    LibraryCopyResponseDto,
    _$LibraryCopyResponseDto,
  ];

  @override
  final String wireName = r'LibraryCopyResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryCopyResponseDto object, {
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
    yield r'copy_identifier';
    yield serializers.serialize(
      object.copyIdentifier,
      specifiedType: const FullType(String),
    );
    yield r'condition';
    yield serializers.serialize(
      object.condition,
      specifiedType: const FullType(String),
    );
    yield r'shelf_location';
    yield object.shelfLocation == null
        ? null
        : serializers.serialize(
            object.shelfLocation,
            specifiedType: const FullType.nullable(String),
          );
    yield r'custody_state';
    yield serializers.serialize(
      object.custodyState,
      specifiedType: const FullType(LibraryCopyResponseDtoCustodyStateEnum),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'retired_at';
    yield object.retiredAt == null
        ? null
        : serializers.serialize(
            object.retiredAt,
            specifiedType: const FullType.nullable(DateTime),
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
    LibraryCopyResponseDto object, {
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
    required LibraryCopyResponseDtoBuilder result,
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
        case r'copy_identifier':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.copyIdentifier = valueDes;
          break;
        case r'condition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.condition = valueDes;
          break;
        case r'shelf_location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.shelfLocation = valueDes;
          break;
        case r'custody_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LibraryCopyResponseDtoCustodyStateEnum,
                    ),
                  )
                  as LibraryCopyResponseDtoCustodyStateEnum;
          result.custodyState = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'retired_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.retiredAt = valueDes;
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
  LibraryCopyResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryCopyResponseDtoBuilder();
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

class LibraryCopyResponseDtoCustodyStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'AVAILABLE')
  static const LibraryCopyResponseDtoCustodyStateEnum AVAILABLE =
      _$libraryCopyResponseDtoCustodyStateEnum_AVAILABLE;
  @BuiltValueEnumConst(wireName: r'RESERVED')
  static const LibraryCopyResponseDtoCustodyStateEnum RESERVED =
      _$libraryCopyResponseDtoCustodyStateEnum_RESERVED;
  @BuiltValueEnumConst(wireName: r'ON_LOAN')
  static const LibraryCopyResponseDtoCustodyStateEnum ON_LOAN =
      _$libraryCopyResponseDtoCustodyStateEnum_ON_LOAN;
  @BuiltValueEnumConst(wireName: r'LOST')
  static const LibraryCopyResponseDtoCustodyStateEnum LOST =
      _$libraryCopyResponseDtoCustodyStateEnum_LOST;
  @BuiltValueEnumConst(wireName: r'RETIRED')
  static const LibraryCopyResponseDtoCustodyStateEnum RETIRED =
      _$libraryCopyResponseDtoCustodyStateEnum_RETIRED;

  static Serializer<LibraryCopyResponseDtoCustodyStateEnum> get serializer =>
      _$libraryCopyResponseDtoCustodyStateEnumSerializer;

  const LibraryCopyResponseDtoCustodyStateEnum._(String name) : super(name);

  static BuiltSet<LibraryCopyResponseDtoCustodyStateEnum> get values =>
      _$libraryCopyResponseDtoCustodyStateEnumValues;
  static LibraryCopyResponseDtoCustodyStateEnum valueOf(String name) =>
      _$libraryCopyResponseDtoCustodyStateEnumValueOf(name);
}
