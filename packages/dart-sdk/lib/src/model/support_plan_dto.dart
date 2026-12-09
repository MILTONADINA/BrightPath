//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'support_plan_dto.g.dart';

/// SupportPlanDto
///
/// Properties:
/// * [caseId]
/// * [version]
/// * [goals]
@BuiltValue()
abstract class SupportPlanDto
    implements Built<SupportPlanDto, SupportPlanDtoBuilder> {
  @BuiltValueField(wireName: r'case_id')
  String get caseId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'goals')
  BuiltList<String> get goals;

  SupportPlanDto._();

  factory SupportPlanDto([void updates(SupportPlanDtoBuilder b)]) =
      _$SupportPlanDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SupportPlanDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SupportPlanDto> get serializer =>
      _$SupportPlanDtoSerializer();
}

class _$SupportPlanDtoSerializer
    implements PrimitiveSerializer<SupportPlanDto> {
  @override
  final Iterable<Type> types = const [SupportPlanDto, _$SupportPlanDto];

  @override
  final String wireName = r'SupportPlanDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SupportPlanDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'case_id';
    yield serializers.serialize(
      object.caseId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'goals';
    yield serializers.serialize(
      object.goals,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SupportPlanDto object, {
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
    required SupportPlanDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'case_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.caseId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SupportPlanDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SupportPlanDtoBuilder();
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
