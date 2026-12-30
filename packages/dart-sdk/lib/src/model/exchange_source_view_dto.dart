//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'exchange_source_view_dto.g.dart';

/// ExchangeSourceViewDto
///
/// Properties:
/// * [family]
/// * [sourceRef]
/// * [sourceVersion]
/// * [source_]
/// * [state]
/// * [publicationId]
/// * [publicationVersion]
@BuiltValue()
abstract class ExchangeSourceViewDto
    implements Built<ExchangeSourceViewDto, ExchangeSourceViewDtoBuilder> {
  @BuiltValueField(wireName: r'family')
  String get family;

  @BuiltValueField(wireName: r'source_ref')
  String get sourceRef;

  @BuiltValueField(wireName: r'source_version')
  num get sourceVersion;

  @BuiltValueField(wireName: r'source')
  BuiltMap<String, JsonObject?> get source_;

  @BuiltValueField(wireName: r'state')
  ExchangeSourceViewDtoStateEnum get state;
  // enum stateEnum {  draft,  reviewed,  revoked,  };

  @BuiltValueField(wireName: r'publication_id')
  String? get publicationId;

  @BuiltValueField(wireName: r'publication_version')
  num? get publicationVersion;

  ExchangeSourceViewDto._();

  factory ExchangeSourceViewDto(
      [void updates(ExchangeSourceViewDtoBuilder b)]) = _$ExchangeSourceViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ExchangeSourceViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ExchangeSourceViewDto> get serializer =>
      _$ExchangeSourceViewDtoSerializer();
}

class _$ExchangeSourceViewDtoSerializer
    implements PrimitiveSerializer<ExchangeSourceViewDto> {
  @override
  final Iterable<Type> types = const [
    ExchangeSourceViewDto,
    _$ExchangeSourceViewDto
  ];

  @override
  final String wireName = r'ExchangeSourceViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ExchangeSourceViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(String),
    );
    yield r'source_ref';
    yield serializers.serialize(
      object.sourceRef,
      specifiedType: const FullType(String),
    );
    yield r'source_version';
    yield serializers.serialize(
      object.sourceVersion,
      specifiedType: const FullType(num),
    );
    yield r'source';
    yield serializers.serialize(
      object.source_,
      specifiedType: const FullType(
          BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(ExchangeSourceViewDtoStateEnum),
    );
    yield r'publication_id';
    yield object.publicationId == null
        ? null
        : serializers.serialize(
            object.publicationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'publication_version';
    yield object.publicationVersion == null
        ? null
        : serializers.serialize(
            object.publicationVersion,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ExchangeSourceViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required ExchangeSourceViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'family':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.family = valueDes;
          break;
        case r'source_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceRef = valueDes;
          break;
        case r'source_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.sourceVersion = valueDes;
          break;
        case r'source':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
          ) as BuiltMap<String, JsonObject?>;
          result.source_.replace(valueDes);
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ExchangeSourceViewDtoStateEnum),
          ) as ExchangeSourceViewDtoStateEnum;
          result.state = valueDes;
          break;
        case r'publication_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.publicationId = valueDes;
          break;
        case r'publication_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.publicationVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ExchangeSourceViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ExchangeSourceViewDtoBuilder();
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

class ExchangeSourceViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const ExchangeSourceViewDtoStateEnum draft =
      _$exchangeSourceViewDtoStateEnum_draft;
  @BuiltValueEnumConst(wireName: r'reviewed')
  static const ExchangeSourceViewDtoStateEnum reviewed =
      _$exchangeSourceViewDtoStateEnum_reviewed;
  @BuiltValueEnumConst(wireName: r'revoked')
  static const ExchangeSourceViewDtoStateEnum revoked =
      _$exchangeSourceViewDtoStateEnum_revoked;

  static Serializer<ExchangeSourceViewDtoStateEnum> get serializer =>
      _$exchangeSourceViewDtoStateEnumSerializer;

  const ExchangeSourceViewDtoStateEnum._(String name) : super(name);

  static BuiltSet<ExchangeSourceViewDtoStateEnum> get values =>
      _$exchangeSourceViewDtoStateEnumValues;
  static ExchangeSourceViewDtoStateEnum valueOf(String name) =>
      _$exchangeSourceViewDtoStateEnumValueOf(name);
}
