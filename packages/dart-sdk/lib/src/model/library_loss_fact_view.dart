//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_loss_fact_view.g.dart';

/// LibraryLossFactView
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
/// * [tenantId]
/// * [organizationId]
@BuiltValue()
abstract class LibraryLossFactView
    implements Built<LibraryLossFactView, LibraryLossFactViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'loss_id')
  String get lossId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'event')
  LibraryLossFactViewEventEnum get event;
  // enum eventEnum {  recorded,  reviewed,  corrected,  };

  @BuiltValueField(wireName: r'kind')
  LibraryLossFactViewKindEnum get kind;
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

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  LibraryLossFactView._();

  factory LibraryLossFactView([void updates(LibraryLossFactViewBuilder b)]) =
      _$LibraryLossFactView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryLossFactViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryLossFactView> get serializer =>
      _$LibraryLossFactViewSerializer();
}

class _$LibraryLossFactViewSerializer
    implements PrimitiveSerializer<LibraryLossFactView> {
  @override
  final Iterable<Type> types = const [
    LibraryLossFactView,
    _$LibraryLossFactView,
  ];

  @override
  final String wireName = r'LibraryLossFactView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryLossFactView object, {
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
      specifiedType: const FullType(LibraryLossFactViewEventEnum),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(LibraryLossFactViewKindEnum),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryLossFactView object, {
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
    required LibraryLossFactViewBuilder result,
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
                    specifiedType: const FullType(LibraryLossFactViewEventEnum),
                  )
                  as LibraryLossFactViewEventEnum;
          result.event = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(LibraryLossFactViewKindEnum),
                  )
                  as LibraryLossFactViewKindEnum;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryLossFactView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryLossFactViewBuilder();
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

class LibraryLossFactViewEventEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'recorded')
  static const LibraryLossFactViewEventEnum recorded =
      _$libraryLossFactViewEventEnum_recorded;
  @BuiltValueEnumConst(wireName: r'reviewed')
  static const LibraryLossFactViewEventEnum reviewed =
      _$libraryLossFactViewEventEnum_reviewed;
  @BuiltValueEnumConst(wireName: r'corrected')
  static const LibraryLossFactViewEventEnum corrected =
      _$libraryLossFactViewEventEnum_corrected;

  static Serializer<LibraryLossFactViewEventEnum> get serializer =>
      _$libraryLossFactViewEventEnumSerializer;

  const LibraryLossFactViewEventEnum._(String name) : super(name);

  static BuiltSet<LibraryLossFactViewEventEnum> get values =>
      _$libraryLossFactViewEventEnumValues;
  static LibraryLossFactViewEventEnum valueOf(String name) =>
      _$libraryLossFactViewEventEnumValueOf(name);
}

class LibraryLossFactViewKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'lost')
  static const LibraryLossFactViewKindEnum lost =
      _$libraryLossFactViewKindEnum_lost;
  @BuiltValueEnumConst(wireName: r'damaged')
  static const LibraryLossFactViewKindEnum damaged =
      _$libraryLossFactViewKindEnum_damaged;

  static Serializer<LibraryLossFactViewKindEnum> get serializer =>
      _$libraryLossFactViewKindEnumSerializer;

  const LibraryLossFactViewKindEnum._(String name) : super(name);

  static BuiltSet<LibraryLossFactViewKindEnum> get values =>
      _$libraryLossFactViewKindEnumValues;
  static LibraryLossFactViewKindEnum valueOf(String name) =>
      _$libraryLossFactViewKindEnumValueOf(name);
}
