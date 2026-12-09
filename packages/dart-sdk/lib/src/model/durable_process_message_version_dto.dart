//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_message_version_dto.g.dart';

/// DurableProcessMessageVersionDto
///
/// Properties:
/// * [messageId]
/// * [version]
/// * [kind]
/// * [content]
/// * [attachmentsRetained] - Number of accepted attachment identities retained
/// * [audienceSize] - Audience size of this version (never larger than the original)
/// * [editorId]
/// * [replayed] - True when the intent was already committed
/// * [createdAt]
@BuiltValue()
abstract class DurableProcessMessageVersionDto
    implements
        Built<
          DurableProcessMessageVersionDto,
          DurableProcessMessageVersionDtoBuilder
        > {
  @BuiltValueField(wireName: r'message_id')
  String get messageId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'kind')
  DurableProcessMessageVersionDtoKindEnum get kind;
  // enum kindEnum {  ORIGINAL,  EDIT,  RETRACTION,  };

  @BuiltValueField(wireName: r'content')
  String? get content;

  /// Number of accepted attachment identities retained
  @BuiltValueField(wireName: r'attachments_retained')
  num get attachmentsRetained;

  /// Audience size of this version (never larger than the original)
  @BuiltValueField(wireName: r'audience_size')
  num get audienceSize;

  @BuiltValueField(wireName: r'editor_id')
  String get editorId;

  /// True when the intent was already committed
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  DurableProcessMessageVersionDto._();

  factory DurableProcessMessageVersionDto([
    void updates(DurableProcessMessageVersionDtoBuilder b),
  ]) = _$DurableProcessMessageVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessMessageVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessMessageVersionDto> get serializer =>
      _$DurableProcessMessageVersionDtoSerializer();
}

class _$DurableProcessMessageVersionDtoSerializer
    implements PrimitiveSerializer<DurableProcessMessageVersionDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessMessageVersionDto,
    _$DurableProcessMessageVersionDto,
  ];

  @override
  final String wireName = r'DurableProcessMessageVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessMessageVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'message_id';
    yield serializers.serialize(
      object.messageId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(DurableProcessMessageVersionDtoKindEnum),
    );
    if (object.content != null) {
      yield r'content';
      yield serializers.serialize(
        object.content,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'attachments_retained';
    yield serializers.serialize(
      object.attachmentsRetained,
      specifiedType: const FullType(num),
    );
    yield r'audience_size';
    yield serializers.serialize(
      object.audienceSize,
      specifiedType: const FullType(num),
    );
    yield r'editor_id';
    yield serializers.serialize(
      object.editorId,
      specifiedType: const FullType(String),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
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
    DurableProcessMessageVersionDto object, {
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
    required DurableProcessMessageVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'message_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.messageId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DurableProcessMessageVersionDtoKindEnum,
                    ),
                  )
                  as DurableProcessMessageVersionDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'content':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.content = valueDes;
          break;
        case r'attachments_retained':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.attachmentsRetained = valueDes;
          break;
        case r'audience_size':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.audienceSize = valueDes;
          break;
        case r'editor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.editorId = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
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
  DurableProcessMessageVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessMessageVersionDtoBuilder();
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

class DurableProcessMessageVersionDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ORIGINAL')
  static const DurableProcessMessageVersionDtoKindEnum ORIGINAL =
      _$durableProcessMessageVersionDtoKindEnum_ORIGINAL;
  @BuiltValueEnumConst(wireName: r'EDIT')
  static const DurableProcessMessageVersionDtoKindEnum EDIT =
      _$durableProcessMessageVersionDtoKindEnum_EDIT;
  @BuiltValueEnumConst(wireName: r'RETRACTION')
  static const DurableProcessMessageVersionDtoKindEnum RETRACTION =
      _$durableProcessMessageVersionDtoKindEnum_RETRACTION;

  static Serializer<DurableProcessMessageVersionDtoKindEnum> get serializer =>
      _$durableProcessMessageVersionDtoKindEnumSerializer;

  const DurableProcessMessageVersionDtoKindEnum._(String name) : super(name);

  static BuiltSet<DurableProcessMessageVersionDtoKindEnum> get values =>
      _$durableProcessMessageVersionDtoKindEnumValues;
  static DurableProcessMessageVersionDtoKindEnum valueOf(String name) =>
      _$durableProcessMessageVersionDtoKindEnumValueOf(name);
}
