//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'catalogue_staged_dto.g.dart';

/// CatalogueStagedDto
///
/// Properties:
/// * [state]
/// * [sourceRef]
/// * [sourceVersion]
@BuiltValue()
abstract class CatalogueStagedDto
    implements Built<CatalogueStagedDto, CatalogueStagedDtoBuilder> {
  @BuiltValueField(wireName: r'state')
  CatalogueStagedDtoStateEnum get state;
  // enum stateEnum {  draft,  };

  @BuiltValueField(wireName: r'sourceRef')
  String get sourceRef;

  @BuiltValueField(wireName: r'sourceVersion')
  num get sourceVersion;

  CatalogueStagedDto._();

  factory CatalogueStagedDto([void updates(CatalogueStagedDtoBuilder b)]) =
      _$CatalogueStagedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CatalogueStagedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CatalogueStagedDto> get serializer =>
      _$CatalogueStagedDtoSerializer();
}

class _$CatalogueStagedDtoSerializer
    implements PrimitiveSerializer<CatalogueStagedDto> {
  @override
  final Iterable<Type> types = const [CatalogueStagedDto, _$CatalogueStagedDto];

  @override
  final String wireName = r'CatalogueStagedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CatalogueStagedDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(CatalogueStagedDtoStateEnum),
    );
    yield r'sourceRef';
    yield serializers.serialize(
      object.sourceRef,
      specifiedType: const FullType(String),
    );
    yield r'sourceVersion';
    yield serializers.serialize(
      object.sourceVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CatalogueStagedDto object, {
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
    required CatalogueStagedDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CatalogueStagedDtoStateEnum),
          ) as CatalogueStagedDtoStateEnum;
          result.state = valueDes;
          break;
        case r'sourceRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceRef = valueDes;
          break;
        case r'sourceVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.sourceVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CatalogueStagedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CatalogueStagedDtoBuilder();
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

class CatalogueStagedDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const CatalogueStagedDtoStateEnum draft =
      _$catalogueStagedDtoStateEnum_draft;

  static Serializer<CatalogueStagedDtoStateEnum> get serializer =>
      _$catalogueStagedDtoStateEnumSerializer;

  const CatalogueStagedDtoStateEnum._(String name) : super(name);

  static BuiltSet<CatalogueStagedDtoStateEnum> get values =>
      _$catalogueStagedDtoStateEnumValues;
  static CatalogueStagedDtoStateEnum valueOf(String name) =>
      _$catalogueStagedDtoStateEnumValueOf(name);
}
