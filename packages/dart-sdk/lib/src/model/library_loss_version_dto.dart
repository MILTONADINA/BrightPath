//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_loss_version_dto.g.dart';

/// LibraryLossVersionDto
///
/// Properties:
/// * [id]
/// * [lossId]
/// * [version]
/// * [event]
/// * [kind]
/// * [decision]
/// * [copyId]
/// * [borrowingId]
/// * [note]
/// * [supersedesVersion]
/// * [reason]
/// * [recordedBy]
/// * [createdAt]
@BuiltValue()
abstract class LibraryLossVersionDto
    implements Built<LibraryLossVersionDto, LibraryLossVersionDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'loss_id')
  String get lossId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'event')
  LibraryLossVersionDtoEventEnum get event;
  // enum eventEnum {  recorded,  reviewed,  corrected,  };

  @BuiltValueField(wireName: r'kind')
  LibraryLossVersionDtoKindEnum get kind;
  // enum kindEnum {  lost,  damaged,  };

  @BuiltValueField(wireName: r'decision')
  String? get decision;

  @BuiltValueField(wireName: r'copy_id')
  String get copyId;

  @BuiltValueField(wireName: r'borrowing_id')
  String? get borrowingId;

  @BuiltValueField(wireName: r'note')
  String? get note;

  @BuiltValueField(wireName: r'supersedes_version')
  num? get supersedesVersion;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'recorded_by')
  String get recordedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LibraryLossVersionDto._();

  factory LibraryLossVersionDto([
    void updates(LibraryLossVersionDtoBuilder b),
  ]) = _$LibraryLossVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryLossVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryLossVersionDto> get serializer =>
      _$LibraryLossVersionDtoSerializer();
}

class _$LibraryLossVersionDtoSerializer
    implements PrimitiveSerializer<LibraryLossVersionDto> {
  @override
  final Iterable<Type> types = const [
    LibraryLossVersionDto,
    _$LibraryLossVersionDto,
  ];

  @override
  final String wireName = r'LibraryLossVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryLossVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'loss_id';
    yield serializers.serialize(
      object.lossId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'event';
    yield serializers.serialize(
      object.event,
      specifiedType: const FullType(LibraryLossVersionDtoEventEnum),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(LibraryLossVersionDtoKindEnum),
    );
    yield r'decision';
    yield object.decision == null
        ? null
        : serializers.serialize(
            object.decision,
            specifiedType: const FullType.nullable(String),
          );
    yield r'copy_id';
    yield serializers.serialize(
      object.copyId,
      specifiedType: const FullType(String),
    );
    yield r'borrowing_id';
    yield object.borrowingId == null
        ? null
        : serializers.serialize(
            object.borrowingId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'note';
    yield object.note == null
        ? null
        : serializers.serialize(
            object.note,
            specifiedType: const FullType.nullable(String),
          );
    yield r'supersedes_version';
    yield object.supersedesVersion == null
        ? null
        : serializers.serialize(
            object.supersedesVersion,
            specifiedType: const FullType.nullable(num),
          );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'recorded_by';
    yield serializers.serialize(
      object.recordedBy,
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
    LibraryLossVersionDto object, {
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
    required LibraryLossVersionDtoBuilder result,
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
        case r'loss_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lossId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'event':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LibraryLossVersionDtoEventEnum,
                    ),
                  )
                  as LibraryLossVersionDtoEventEnum;
          result.event = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LibraryLossVersionDtoKindEnum,
                    ),
                  )
                  as LibraryLossVersionDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.decision = valueDes;
          break;
        case r'copy_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.copyId = valueDes;
          break;
        case r'borrowing_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.borrowingId = valueDes;
          break;
        case r'note':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.note = valueDes;
          break;
        case r'supersedes_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.supersedesVersion = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        case r'recorded_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordedBy = valueDes;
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
  LibraryLossVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryLossVersionDtoBuilder();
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

class LibraryLossVersionDtoEventEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'recorded')
  static const LibraryLossVersionDtoEventEnum recorded =
      _$libraryLossVersionDtoEventEnum_recorded;
  @BuiltValueEnumConst(wireName: r'reviewed')
  static const LibraryLossVersionDtoEventEnum reviewed =
      _$libraryLossVersionDtoEventEnum_reviewed;
  @BuiltValueEnumConst(wireName: r'corrected')
  static const LibraryLossVersionDtoEventEnum corrected =
      _$libraryLossVersionDtoEventEnum_corrected;

  static Serializer<LibraryLossVersionDtoEventEnum> get serializer =>
      _$libraryLossVersionDtoEventEnumSerializer;

  const LibraryLossVersionDtoEventEnum._(String name) : super(name);

  static BuiltSet<LibraryLossVersionDtoEventEnum> get values =>
      _$libraryLossVersionDtoEventEnumValues;
  static LibraryLossVersionDtoEventEnum valueOf(String name) =>
      _$libraryLossVersionDtoEventEnumValueOf(name);
}

class LibraryLossVersionDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'lost')
  static const LibraryLossVersionDtoKindEnum lost =
      _$libraryLossVersionDtoKindEnum_lost;
  @BuiltValueEnumConst(wireName: r'damaged')
  static const LibraryLossVersionDtoKindEnum damaged =
      _$libraryLossVersionDtoKindEnum_damaged;

  static Serializer<LibraryLossVersionDtoKindEnum> get serializer =>
      _$libraryLossVersionDtoKindEnumSerializer;

  const LibraryLossVersionDtoKindEnum._(String name) : super(name);

  static BuiltSet<LibraryLossVersionDtoKindEnum> get values =>
      _$libraryLossVersionDtoKindEnumValues;
  static LibraryLossVersionDtoKindEnum valueOf(String name) =>
      _$libraryLossVersionDtoKindEnumValueOf(name);
}
