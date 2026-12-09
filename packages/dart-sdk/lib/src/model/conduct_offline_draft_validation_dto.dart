//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/conduct_offline_draft_item_result_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_offline_draft_validation_dto.g.dart';

/// ConductOfflineDraftValidationDto
///
/// Properties:
/// * [results]
/// * [submitted] - Always false: validation creates no record and is not a submission
@BuiltValue()
abstract class ConductOfflineDraftValidationDto
    implements
        Built<
          ConductOfflineDraftValidationDto,
          ConductOfflineDraftValidationDtoBuilder
        > {
  @BuiltValueField(wireName: r'results')
  BuiltList<ConductOfflineDraftItemResultDto> get results;

  /// Always false: validation creates no record and is not a submission
  @BuiltValueField(wireName: r'submitted')
  bool get submitted;

  ConductOfflineDraftValidationDto._();

  factory ConductOfflineDraftValidationDto([
    void updates(ConductOfflineDraftValidationDtoBuilder b),
  ]) = _$ConductOfflineDraftValidationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductOfflineDraftValidationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductOfflineDraftValidationDto> get serializer =>
      _$ConductOfflineDraftValidationDtoSerializer();
}

class _$ConductOfflineDraftValidationDtoSerializer
    implements PrimitiveSerializer<ConductOfflineDraftValidationDto> {
  @override
  final Iterable<Type> types = const [
    ConductOfflineDraftValidationDto,
    _$ConductOfflineDraftValidationDto,
  ];

  @override
  final String wireName = r'ConductOfflineDraftValidationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductOfflineDraftValidationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'results';
    yield serializers.serialize(
      object.results,
      specifiedType: const FullType(BuiltList, [
        FullType(ConductOfflineDraftItemResultDto),
      ]),
    );
    yield r'submitted';
    yield serializers.serialize(
      object.submitted,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductOfflineDraftValidationDto object, {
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
    required ConductOfflineDraftValidationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'results':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ConductOfflineDraftItemResultDto),
                    ]),
                  )
                  as BuiltList<ConductOfflineDraftItemResultDto>;
          result.results.replace(valueDes);
          break;
        case r'submitted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.submitted = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductOfflineDraftValidationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductOfflineDraftValidationDtoBuilder();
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
