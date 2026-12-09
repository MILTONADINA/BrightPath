//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'upsert_support_plan_dto.g.dart';

/// UpsertSupportPlanDto
///
/// Properties:
/// * [goals] - Plan goals; each at most 280 characters
/// * [baseVersion] - Version the caller edited; stale base returns 409
/// * [intentId] - Request intent
@BuiltValue()
abstract class UpsertSupportPlanDto
    implements Built<UpsertSupportPlanDto, UpsertSupportPlanDtoBuilder> {
  /// Plan goals; each at most 280 characters
  @BuiltValueField(wireName: r'goals')
  BuiltList<String> get goals;

  /// Version the caller edited; stale base returns 409
  @BuiltValueField(wireName: r'base_version')
  num? get baseVersion;

  /// Request intent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  UpsertSupportPlanDto._();

  factory UpsertSupportPlanDto([void updates(UpsertSupportPlanDtoBuilder b)]) =
      _$UpsertSupportPlanDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpsertSupportPlanDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpsertSupportPlanDto> get serializer =>
      _$UpsertSupportPlanDtoSerializer();
}

class _$UpsertSupportPlanDtoSerializer
    implements PrimitiveSerializer<UpsertSupportPlanDto> {
  @override
  final Iterable<Type> types = const [
    UpsertSupportPlanDto,
    _$UpsertSupportPlanDto,
  ];

  @override
  final String wireName = r'UpsertSupportPlanDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpsertSupportPlanDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'goals';
    yield serializers.serialize(
      object.goals,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.baseVersion != null) {
      yield r'base_version';
      yield serializers.serialize(
        object.baseVersion,
        specifiedType: const FullType(num),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UpsertSupportPlanDto object, {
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
    required UpsertSupportPlanDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'goals':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.goals.replace(valueDes);
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpsertSupportPlanDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpsertSupportPlanDtoBuilder();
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
