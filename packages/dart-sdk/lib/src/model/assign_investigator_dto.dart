//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assign_investigator_dto.g.dart';

/// AssignInvestigatorDto
///
/// Properties:
/// * [intentId] - Client intent identity; a replay returns the first assignment
/// * [investigatorUserId] - Investigator (a current user of the case school)
@BuiltValue()
abstract class AssignInvestigatorDto
    implements Built<AssignInvestigatorDto, AssignInvestigatorDtoBuilder> {
  /// Client intent identity; a replay returns the first assignment
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Investigator (a current user of the case school)
  @BuiltValueField(wireName: r'investigator_user_id')
  String get investigatorUserId;

  AssignInvestigatorDto._();

  factory AssignInvestigatorDto([
    void updates(AssignInvestigatorDtoBuilder b),
  ]) = _$AssignInvestigatorDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignInvestigatorDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignInvestigatorDto> get serializer =>
      _$AssignInvestigatorDtoSerializer();
}

class _$AssignInvestigatorDtoSerializer
    implements PrimitiveSerializer<AssignInvestigatorDto> {
  @override
  final Iterable<Type> types = const [
    AssignInvestigatorDto,
    _$AssignInvestigatorDto,
  ];

  @override
  final String wireName = r'AssignInvestigatorDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignInvestigatorDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'investigator_user_id';
    yield serializers.serialize(
      object.investigatorUserId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignInvestigatorDto object, {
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
    required AssignInvestigatorDtoBuilder result,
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
        case r'investigator_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.investigatorUserId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssignInvestigatorDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignInvestigatorDtoBuilder();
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
