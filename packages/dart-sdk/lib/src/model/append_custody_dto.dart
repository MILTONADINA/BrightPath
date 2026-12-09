//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'append_custody_dto.g.dart';

/// AppendCustodyDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay with it appends once
/// * [kind] - Custody change kind
/// * [objectDigest] - SHA-256 hex digest of the object as it stands after this change; a correction carries the corrected digest
@BuiltValue()
abstract class AppendCustodyDto
    implements Built<AppendCustodyDto, AppendCustodyDtoBuilder> {
  /// Client-generated intent id; a replay with it appends once
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Custody change kind
  @BuiltValueField(wireName: r'kind')
  AppendCustodyDtoKindEnum get kind;
  // enum kindEnum {  quarantined,  released,  correction_appended,  };

  /// SHA-256 hex digest of the object as it stands after this change; a correction carries the corrected digest
  @BuiltValueField(wireName: r'object_digest')
  String get objectDigest;

  AppendCustodyDto._();

  factory AppendCustodyDto([void updates(AppendCustodyDtoBuilder b)]) =
      _$AppendCustodyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AppendCustodyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AppendCustodyDto> get serializer =>
      _$AppendCustodyDtoSerializer();
}

class _$AppendCustodyDtoSerializer
    implements PrimitiveSerializer<AppendCustodyDto> {
  @override
  final Iterable<Type> types = const [AppendCustodyDto, _$AppendCustodyDto];

  @override
  final String wireName = r'AppendCustodyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AppendCustodyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(AppendCustodyDtoKindEnum),
    );
    yield r'object_digest';
    yield serializers.serialize(
      object.objectDigest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AppendCustodyDto object, {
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
    required AppendCustodyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AppendCustodyDtoKindEnum),
                  )
                  as AppendCustodyDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'object_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.objectDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AppendCustodyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AppendCustodyDtoBuilder();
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

class AppendCustodyDtoKindEnum extends EnumClass {
  /// Custody change kind
  @BuiltValueEnumConst(wireName: r'quarantined')
  static const AppendCustodyDtoKindEnum quarantined =
      _$appendCustodyDtoKindEnum_quarantined;

  /// Custody change kind
  @BuiltValueEnumConst(wireName: r'released')
  static const AppendCustodyDtoKindEnum released =
      _$appendCustodyDtoKindEnum_released;

  /// Custody change kind
  @BuiltValueEnumConst(wireName: r'correction_appended')
  static const AppendCustodyDtoKindEnum correctionAppended =
      _$appendCustodyDtoKindEnum_correctionAppended;

  static Serializer<AppendCustodyDtoKindEnum> get serializer =>
      _$appendCustodyDtoKindEnumSerializer;

  const AppendCustodyDtoKindEnum._(String name) : super(name);

  static BuiltSet<AppendCustodyDtoKindEnum> get values =>
      _$appendCustodyDtoKindEnumValues;
  static AppendCustodyDtoKindEnum valueOf(String name) =>
      _$appendCustodyDtoKindEnumValueOf(name);
}
