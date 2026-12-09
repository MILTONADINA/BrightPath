//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_welfare_event_dto.g.dart';

/// RecordWelfareEventDto
///
/// Properties:
/// * [intentId] - Client-generated idempotency key for this welfare event
/// * [learnerId] - Learner the support is recorded for
/// * [category] - Closed support category
/// * [detail] - Support detail; visible only to the purpose-limited audience
@BuiltValue()
abstract class RecordWelfareEventDto
    implements Built<RecordWelfareEventDto, RecordWelfareEventDtoBuilder> {
  /// Client-generated idempotency key for this welfare event
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Learner the support is recorded for
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  /// Closed support category
  @BuiltValueField(wireName: r'category')
  RecordWelfareEventDtoCategoryEnum get category;
  // enum categoryEnum {  WELFARE_SUPPORT,  COUNSELLING_SUPPORT,  HEALTH_SUPPORT,  };

  /// Support detail; visible only to the purpose-limited audience
  @BuiltValueField(wireName: r'detail')
  String get detail;

  RecordWelfareEventDto._();

  factory RecordWelfareEventDto([
    void updates(RecordWelfareEventDtoBuilder b),
  ]) = _$RecordWelfareEventDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordWelfareEventDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordWelfareEventDto> get serializer =>
      _$RecordWelfareEventDtoSerializer();
}

class _$RecordWelfareEventDtoSerializer
    implements PrimitiveSerializer<RecordWelfareEventDto> {
  @override
  final Iterable<Type> types = const [
    RecordWelfareEventDto,
    _$RecordWelfareEventDto,
  ];

  @override
  final String wireName = r'RecordWelfareEventDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordWelfareEventDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'category';
    yield serializers.serialize(
      object.category,
      specifiedType: const FullType(RecordWelfareEventDtoCategoryEnum),
    );
    yield r'detail';
    yield serializers.serialize(
      object.detail,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordWelfareEventDto object, {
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
    required RecordWelfareEventDtoBuilder result,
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
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordWelfareEventDtoCategoryEnum,
                    ),
                  )
                  as RecordWelfareEventDtoCategoryEnum;
          result.category = valueDes;
          break;
        case r'detail':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.detail = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordWelfareEventDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordWelfareEventDtoBuilder();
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

class RecordWelfareEventDtoCategoryEnum extends EnumClass {
  /// Closed support category
  @BuiltValueEnumConst(wireName: r'WELFARE_SUPPORT')
  static const RecordWelfareEventDtoCategoryEnum WELFARE_SUPPORT =
      _$recordWelfareEventDtoCategoryEnum_WELFARE_SUPPORT;

  /// Closed support category
  @BuiltValueEnumConst(wireName: r'COUNSELLING_SUPPORT')
  static const RecordWelfareEventDtoCategoryEnum COUNSELLING_SUPPORT =
      _$recordWelfareEventDtoCategoryEnum_COUNSELLING_SUPPORT;

  /// Closed support category
  @BuiltValueEnumConst(wireName: r'HEALTH_SUPPORT')
  static const RecordWelfareEventDtoCategoryEnum HEALTH_SUPPORT =
      _$recordWelfareEventDtoCategoryEnum_HEALTH_SUPPORT;

  static Serializer<RecordWelfareEventDtoCategoryEnum> get serializer =>
      _$recordWelfareEventDtoCategoryEnumSerializer;

  const RecordWelfareEventDtoCategoryEnum._(String name) : super(name);

  static BuiltSet<RecordWelfareEventDtoCategoryEnum> get values =>
      _$recordWelfareEventDtoCategoryEnumValues;
  static RecordWelfareEventDtoCategoryEnum valueOf(String name) =>
      _$recordWelfareEventDtoCategoryEnumValueOf(name);
}
