//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'policy_version_dto.g.dart';

/// PolicyVersionDto
///
/// Properties:
/// * [id]
/// * [version]
/// * [lawfulBases]
/// * [separationOfDutyRequired]
/// * [approvedByRef]
@BuiltValue()
abstract class PolicyVersionDto
    implements Built<PolicyVersionDto, PolicyVersionDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'lawful_bases')
  BuiltList<String> get lawfulBases;

  @BuiltValueField(wireName: r'separation_of_duty_required')
  bool get separationOfDutyRequired;

  @BuiltValueField(wireName: r'approved_by_ref')
  String get approvedByRef;

  PolicyVersionDto._();

  factory PolicyVersionDto([void updates(PolicyVersionDtoBuilder b)]) =
      _$PolicyVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PolicyVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PolicyVersionDto> get serializer =>
      _$PolicyVersionDtoSerializer();
}

class _$PolicyVersionDtoSerializer
    implements PrimitiveSerializer<PolicyVersionDto> {
  @override
  final Iterable<Type> types = const [PolicyVersionDto, _$PolicyVersionDto];

  @override
  final String wireName = r'PolicyVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PolicyVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'lawful_bases';
    yield serializers.serialize(
      object.lawfulBases,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'separation_of_duty_required';
    yield serializers.serialize(
      object.separationOfDutyRequired,
      specifiedType: const FullType(bool),
    );
    yield r'approved_by_ref';
    yield serializers.serialize(
      object.approvedByRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PolicyVersionDto object, {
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
    required PolicyVersionDtoBuilder result,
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'lawful_bases':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.lawfulBases.replace(valueDes);
          break;
        case r'separation_of_duty_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.separationOfDutyRequired = valueDes;
          break;
        case r'approved_by_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.approvedByRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PolicyVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PolicyVersionDtoBuilder();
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
