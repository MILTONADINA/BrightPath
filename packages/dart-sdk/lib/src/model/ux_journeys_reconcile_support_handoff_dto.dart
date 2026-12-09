//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ux_journeys_reconcile_support_handoff_dto.g.dart';

/// UxJourneysReconcileSupportHandoffDto
///
/// Properties:
/// * [expectedVersion] - Version the caller last read (CAS)
/// * [reconciliationRef]
@BuiltValue()
abstract class UxJourneysReconcileSupportHandoffDto
    implements
        Built<
          UxJourneysReconcileSupportHandoffDto,
          UxJourneysReconcileSupportHandoffDtoBuilder
        > {
  /// Version the caller last read (CAS)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'reconciliation_ref')
  String get reconciliationRef;

  UxJourneysReconcileSupportHandoffDto._();

  factory UxJourneysReconcileSupportHandoffDto([
    void updates(UxJourneysReconcileSupportHandoffDtoBuilder b),
  ]) = _$UxJourneysReconcileSupportHandoffDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UxJourneysReconcileSupportHandoffDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UxJourneysReconcileSupportHandoffDto> get serializer =>
      _$UxJourneysReconcileSupportHandoffDtoSerializer();
}

class _$UxJourneysReconcileSupportHandoffDtoSerializer
    implements PrimitiveSerializer<UxJourneysReconcileSupportHandoffDto> {
  @override
  final Iterable<Type> types = const [
    UxJourneysReconcileSupportHandoffDto,
    _$UxJourneysReconcileSupportHandoffDto,
  ];

  @override
  final String wireName = r'UxJourneysReconcileSupportHandoffDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UxJourneysReconcileSupportHandoffDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'reconciliation_ref';
    yield serializers.serialize(
      object.reconciliationRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UxJourneysReconcileSupportHandoffDto object, {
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
    required UxJourneysReconcileSupportHandoffDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'reconciliation_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reconciliationRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UxJourneysReconcileSupportHandoffDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UxJourneysReconcileSupportHandoffDtoBuilder();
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
