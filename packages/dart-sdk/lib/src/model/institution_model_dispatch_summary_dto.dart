//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_dispatch_summary_dto.g.dart';

/// InstitutionModelDispatchSummaryDto
///
/// Properties:
/// * [compositionId]
/// * [attempted]
/// * [sentSandbox]
/// * [denied]
/// * [remaining]
@BuiltValue()
abstract class InstitutionModelDispatchSummaryDto
    implements
        Built<
          InstitutionModelDispatchSummaryDto,
          InstitutionModelDispatchSummaryDtoBuilder
        > {
  @BuiltValueField(wireName: r'composition_id')
  String get compositionId;

  @BuiltValueField(wireName: r'attempted')
  num get attempted;

  @BuiltValueField(wireName: r'sent_sandbox')
  num get sentSandbox;

  @BuiltValueField(wireName: r'denied')
  num get denied;

  @BuiltValueField(wireName: r'remaining')
  num get remaining;

  InstitutionModelDispatchSummaryDto._();

  factory InstitutionModelDispatchSummaryDto([
    void updates(InstitutionModelDispatchSummaryDtoBuilder b),
  ]) = _$InstitutionModelDispatchSummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelDispatchSummaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelDispatchSummaryDto> get serializer =>
      _$InstitutionModelDispatchSummaryDtoSerializer();
}

class _$InstitutionModelDispatchSummaryDtoSerializer
    implements PrimitiveSerializer<InstitutionModelDispatchSummaryDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelDispatchSummaryDto,
    _$InstitutionModelDispatchSummaryDto,
  ];

  @override
  final String wireName = r'InstitutionModelDispatchSummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelDispatchSummaryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'composition_id';
    yield serializers.serialize(
      object.compositionId,
      specifiedType: const FullType(String),
    );
    yield r'attempted';
    yield serializers.serialize(
      object.attempted,
      specifiedType: const FullType(num),
    );
    yield r'sent_sandbox';
    yield serializers.serialize(
      object.sentSandbox,
      specifiedType: const FullType(num),
    );
    yield r'denied';
    yield serializers.serialize(
      object.denied,
      specifiedType: const FullType(num),
    );
    yield r'remaining';
    yield serializers.serialize(
      object.remaining,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelDispatchSummaryDto object, {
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
    required InstitutionModelDispatchSummaryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'composition_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.compositionId = valueDes;
          break;
        case r'attempted':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.attempted = valueDes;
          break;
        case r'sent_sandbox':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.sentSandbox = valueDes;
          break;
        case r'denied':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.denied = valueDes;
          break;
        case r'remaining':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.remaining = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelDispatchSummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelDispatchSummaryDtoBuilder();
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
