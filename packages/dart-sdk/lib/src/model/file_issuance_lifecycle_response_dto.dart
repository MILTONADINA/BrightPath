//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'file_issuance_lifecycle_response_dto.g.dart';

/// FileIssuanceLifecycleResponseDto
///
/// Properties:
/// * [id]
/// * [state]
/// * [stateChangedAt]
/// * [ageSeconds]
/// * [conflictId]
/// * [attached]
@BuiltValue()
abstract class FileIssuanceLifecycleResponseDto
    implements
        Built<
          FileIssuanceLifecycleResponseDto,
          FileIssuanceLifecycleResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'state')
  FileIssuanceLifecycleResponseDtoStateEnum get state;
  // enum stateEnum {  RESERVED,  QUARANTINED,  SCAN_PENDING,  USABLE,  REJECTED,  EXPIRED,  CLEANUP_PENDING,  PURGED,  CONFLICT,  };

  @BuiltValueField(wireName: r'stateChangedAt')
  DateTime get stateChangedAt;

  @BuiltValueField(wireName: r'ageSeconds')
  num get ageSeconds;

  @BuiltValueField(wireName: r'conflictId')
  String? get conflictId;

  @BuiltValueField(wireName: r'attached')
  bool get attached;

  FileIssuanceLifecycleResponseDto._();

  factory FileIssuanceLifecycleResponseDto([
    void updates(FileIssuanceLifecycleResponseDtoBuilder b),
  ]) = _$FileIssuanceLifecycleResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FileIssuanceLifecycleResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FileIssuanceLifecycleResponseDto> get serializer =>
      _$FileIssuanceLifecycleResponseDtoSerializer();
}

class _$FileIssuanceLifecycleResponseDtoSerializer
    implements PrimitiveSerializer<FileIssuanceLifecycleResponseDto> {
  @override
  final Iterable<Type> types = const [
    FileIssuanceLifecycleResponseDto,
    _$FileIssuanceLifecycleResponseDto,
  ];

  @override
  final String wireName = r'FileIssuanceLifecycleResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FileIssuanceLifecycleResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(FileIssuanceLifecycleResponseDtoStateEnum),
    );
    yield r'stateChangedAt';
    yield serializers.serialize(
      object.stateChangedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'ageSeconds';
    yield serializers.serialize(
      object.ageSeconds,
      specifiedType: const FullType(num),
    );
    yield r'conflictId';
    yield object.conflictId == null
        ? null
        : serializers.serialize(
            object.conflictId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'attached';
    yield serializers.serialize(
      object.attached,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FileIssuanceLifecycleResponseDto object, {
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
    required FileIssuanceLifecycleResponseDtoBuilder result,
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
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FileIssuanceLifecycleResponseDtoStateEnum,
                    ),
                  )
                  as FileIssuanceLifecycleResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'stateChangedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.stateChangedAt = valueDes;
          break;
        case r'ageSeconds':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.ageSeconds = valueDes;
          break;
        case r'conflictId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.conflictId = valueDes;
          break;
        case r'attached':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.attached = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FileIssuanceLifecycleResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FileIssuanceLifecycleResponseDtoBuilder();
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

class FileIssuanceLifecycleResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RESERVED')
  static const FileIssuanceLifecycleResponseDtoStateEnum RESERVED =
      _$fileIssuanceLifecycleResponseDtoStateEnum_RESERVED;
  @BuiltValueEnumConst(wireName: r'QUARANTINED')
  static const FileIssuanceLifecycleResponseDtoStateEnum QUARANTINED =
      _$fileIssuanceLifecycleResponseDtoStateEnum_QUARANTINED;
  @BuiltValueEnumConst(wireName: r'SCAN_PENDING')
  static const FileIssuanceLifecycleResponseDtoStateEnum SCAN_PENDING =
      _$fileIssuanceLifecycleResponseDtoStateEnum_SCAN_PENDING;
  @BuiltValueEnumConst(wireName: r'USABLE')
  static const FileIssuanceLifecycleResponseDtoStateEnum USABLE =
      _$fileIssuanceLifecycleResponseDtoStateEnum_USABLE;
  @BuiltValueEnumConst(wireName: r'REJECTED')
  static const FileIssuanceLifecycleResponseDtoStateEnum REJECTED =
      _$fileIssuanceLifecycleResponseDtoStateEnum_REJECTED;
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const FileIssuanceLifecycleResponseDtoStateEnum EXPIRED =
      _$fileIssuanceLifecycleResponseDtoStateEnum_EXPIRED;
  @BuiltValueEnumConst(wireName: r'CLEANUP_PENDING')
  static const FileIssuanceLifecycleResponseDtoStateEnum CLEANUP_PENDING =
      _$fileIssuanceLifecycleResponseDtoStateEnum_CLEANUP_PENDING;
  @BuiltValueEnumConst(wireName: r'PURGED')
  static const FileIssuanceLifecycleResponseDtoStateEnum PURGED =
      _$fileIssuanceLifecycleResponseDtoStateEnum_PURGED;
  @BuiltValueEnumConst(wireName: r'CONFLICT')
  static const FileIssuanceLifecycleResponseDtoStateEnum CONFLICT =
      _$fileIssuanceLifecycleResponseDtoStateEnum_CONFLICT;

  static Serializer<FileIssuanceLifecycleResponseDtoStateEnum> get serializer =>
      _$fileIssuanceLifecycleResponseDtoStateEnumSerializer;

  const FileIssuanceLifecycleResponseDtoStateEnum._(String name) : super(name);

  static BuiltSet<FileIssuanceLifecycleResponseDtoStateEnum> get values =>
      _$fileIssuanceLifecycleResponseDtoStateEnumValues;
  static FileIssuanceLifecycleResponseDtoStateEnum valueOf(String name) =>
      _$fileIssuanceLifecycleResponseDtoStateEnumValueOf(name);
}
