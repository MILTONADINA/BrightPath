//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'release_control_receipt_dto.g.dart';

/// ReleaseControlReceiptDto
///
/// Properties:
/// * [receiptId]
/// * [intentId]
/// * [action]
/// * [result]
/// * [reasons]
/// * [manifestId]
/// * [generation]
/// * [createdAt]
@BuiltValue()
abstract class ReleaseControlReceiptDto
    implements
        Built<ReleaseControlReceiptDto, ReleaseControlReceiptDtoBuilder> {
  @BuiltValueField(wireName: r'receipt_id')
  String get receiptId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'action')
  ReleaseControlReceiptDtoActionEnum get action;
  // enum actionEnum {  ADMIT,  ACTIVATE,  ROLLBACK,  EMERGENCY_DISABLE,  };

  @BuiltValueField(wireName: r'result')
  ReleaseControlReceiptDtoResultEnum get result;
  // enum resultEnum {  ADMITTED,  REFUSED,  ACTIVATED,  DENIED,  DISABLED,  };

  @BuiltValueField(wireName: r'reasons')
  BuiltList<String> get reasons;

  @BuiltValueField(wireName: r'manifest_id')
  String? get manifestId;

  @BuiltValueField(wireName: r'generation')
  JsonObject? get generation;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  ReleaseControlReceiptDto._();

  factory ReleaseControlReceiptDto([
    void updates(ReleaseControlReceiptDtoBuilder b),
  ]) = _$ReleaseControlReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReleaseControlReceiptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReleaseControlReceiptDto> get serializer =>
      _$ReleaseControlReceiptDtoSerializer();
}

class _$ReleaseControlReceiptDtoSerializer
    implements PrimitiveSerializer<ReleaseControlReceiptDto> {
  @override
  final Iterable<Type> types = const [
    ReleaseControlReceiptDto,
    _$ReleaseControlReceiptDto,
  ];

  @override
  final String wireName = r'ReleaseControlReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReleaseControlReceiptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'receipt_id';
    yield serializers.serialize(
      object.receiptId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(ReleaseControlReceiptDtoActionEnum),
    );
    yield r'result';
    yield serializers.serialize(
      object.result,
      specifiedType: const FullType(ReleaseControlReceiptDtoResultEnum),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.manifestId != null) {
      yield r'manifest_id';
      yield serializers.serialize(
        object.manifestId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.generation != null) {
      yield r'generation';
      yield serializers.serialize(
        object.generation,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReleaseControlReceiptDto object, {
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
    required ReleaseControlReceiptDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'receipt_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ReleaseControlReceiptDtoActionEnum,
                    ),
                  )
                  as ReleaseControlReceiptDtoActionEnum;
          result.action = valueDes;
          break;
        case r'result':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ReleaseControlReceiptDtoResultEnum,
                    ),
                  )
                  as ReleaseControlReceiptDtoResultEnum;
          result.result = valueDes;
          break;
        case r'reasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.reasons.replace(valueDes);
          break;
        case r'manifest_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.manifestId = valueDes;
          break;
        case r'generation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.generation = valueDes;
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
  ReleaseControlReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReleaseControlReceiptDtoBuilder();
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

class ReleaseControlReceiptDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ADMIT')
  static const ReleaseControlReceiptDtoActionEnum ADMIT =
      _$releaseControlReceiptDtoActionEnum_ADMIT;
  @BuiltValueEnumConst(wireName: r'ACTIVATE')
  static const ReleaseControlReceiptDtoActionEnum ACTIVATE =
      _$releaseControlReceiptDtoActionEnum_ACTIVATE;
  @BuiltValueEnumConst(wireName: r'ROLLBACK')
  static const ReleaseControlReceiptDtoActionEnum ROLLBACK =
      _$releaseControlReceiptDtoActionEnum_ROLLBACK;
  @BuiltValueEnumConst(wireName: r'EMERGENCY_DISABLE')
  static const ReleaseControlReceiptDtoActionEnum EMERGENCY_DISABLE =
      _$releaseControlReceiptDtoActionEnum_EMERGENCY_DISABLE;

  static Serializer<ReleaseControlReceiptDtoActionEnum> get serializer =>
      _$releaseControlReceiptDtoActionEnumSerializer;

  const ReleaseControlReceiptDtoActionEnum._(String name) : super(name);

  static BuiltSet<ReleaseControlReceiptDtoActionEnum> get values =>
      _$releaseControlReceiptDtoActionEnumValues;
  static ReleaseControlReceiptDtoActionEnum valueOf(String name) =>
      _$releaseControlReceiptDtoActionEnumValueOf(name);
}

class ReleaseControlReceiptDtoResultEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ADMITTED')
  static const ReleaseControlReceiptDtoResultEnum ADMITTED =
      _$releaseControlReceiptDtoResultEnum_ADMITTED;
  @BuiltValueEnumConst(wireName: r'REFUSED')
  static const ReleaseControlReceiptDtoResultEnum REFUSED =
      _$releaseControlReceiptDtoResultEnum_REFUSED;
  @BuiltValueEnumConst(wireName: r'ACTIVATED')
  static const ReleaseControlReceiptDtoResultEnum ACTIVATED =
      _$releaseControlReceiptDtoResultEnum_ACTIVATED;
  @BuiltValueEnumConst(wireName: r'DENIED')
  static const ReleaseControlReceiptDtoResultEnum DENIED =
      _$releaseControlReceiptDtoResultEnum_DENIED;
  @BuiltValueEnumConst(wireName: r'DISABLED')
  static const ReleaseControlReceiptDtoResultEnum DISABLED =
      _$releaseControlReceiptDtoResultEnum_DISABLED;

  static Serializer<ReleaseControlReceiptDtoResultEnum> get serializer =>
      _$releaseControlReceiptDtoResultEnumSerializer;

  const ReleaseControlReceiptDtoResultEnum._(String name) : super(name);

  static BuiltSet<ReleaseControlReceiptDtoResultEnum> get values =>
      _$releaseControlReceiptDtoResultEnumValues;
  static ReleaseControlReceiptDtoResultEnum valueOf(String name) =>
      _$releaseControlReceiptDtoResultEnumValueOf(name);
}
