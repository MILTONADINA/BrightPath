//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_return_copy_dto.g.dart';

/// LibraryReturnCopyDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [titleId]
/// * [copyIdentifier]
/// * [condition]
/// * [status]
/// * [custodyVersion]
/// * [retiredAt]
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class LibraryReturnCopyDto
    implements Built<LibraryReturnCopyDto, LibraryReturnCopyDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'title_id')
  String get titleId;

  @BuiltValueField(wireName: r'copy_identifier')
  String get copyIdentifier;

  @BuiltValueField(wireName: r'condition')
  String get condition;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'custody_version')
  num get custodyVersion;

  @BuiltValueField(wireName: r'retired_at')
  DateTime? get retiredAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  LibraryReturnCopyDto._();

  factory LibraryReturnCopyDto([void updates(LibraryReturnCopyDtoBuilder b)]) =
      _$LibraryReturnCopyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryReturnCopyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryReturnCopyDto> get serializer =>
      _$LibraryReturnCopyDtoSerializer();
}

class _$LibraryReturnCopyDtoSerializer
    implements PrimitiveSerializer<LibraryReturnCopyDto> {
  @override
  final Iterable<Type> types = const [
    LibraryReturnCopyDto,
    _$LibraryReturnCopyDto,
  ];

  @override
  final String wireName = r'LibraryReturnCopyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryReturnCopyDto object, {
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
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'custody_version';
    yield serializers.serialize(
      object.custodyVersion,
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
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryReturnCopyDto object, {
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
    required LibraryReturnCopyDtoBuilder result,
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'custody_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.custodyVersion = valueDes;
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
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryReturnCopyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryReturnCopyDtoBuilder();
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
