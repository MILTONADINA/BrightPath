//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/roll_call_entry_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'submit_roll_call_dto.g.dart';

/// SubmitRollCallDto
///
/// Properties:
/// * [baseVersion] - Roll version the submitter based the marks on
/// * [entries]
/// * [intentId] - Client-generated idempotency key for this submission
@BuiltValue()
abstract class SubmitRollCallDto
    implements Built<SubmitRollCallDto, SubmitRollCallDtoBuilder> {
  /// Roll version the submitter based the marks on
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'entries')
  BuiltList<RollCallEntryDto> get entries;

  /// Client-generated idempotency key for this submission
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  SubmitRollCallDto._();

  factory SubmitRollCallDto([void updates(SubmitRollCallDtoBuilder b)]) =
      _$SubmitRollCallDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SubmitRollCallDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SubmitRollCallDto> get serializer =>
      _$SubmitRollCallDtoSerializer();
}

class _$SubmitRollCallDtoSerializer
    implements PrimitiveSerializer<SubmitRollCallDto> {
  @override
  final Iterable<Type> types = const [SubmitRollCallDto, _$SubmitRollCallDto];

  @override
  final String wireName = r'SubmitRollCallDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SubmitRollCallDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'entries';
    yield serializers.serialize(
      object.entries,
      specifiedType: const FullType(BuiltList, [FullType(RollCallEntryDto)]),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SubmitRollCallDto object, {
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
    required SubmitRollCallDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'entries':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(RollCallEntryDto),
                    ]),
                  )
                  as BuiltList<RollCallEntryDto>;
          result.entries.replace(valueDes);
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
  SubmitRollCallDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SubmitRollCallDtoBuilder();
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
