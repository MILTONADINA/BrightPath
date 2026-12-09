//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/conduct_restoration_recorded_view.dart';
import 'package:brightpath_api/src/model/conduct_restoration_decision_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_restoration_status_view.g.dart';

/// ConductRestorationStatusView
///
/// Properties:
/// * [appealId]
/// * [decision]
/// * [restoration]
/// * [restorationPending]
@BuiltValue()
abstract class ConductRestorationStatusView
    implements
        Built<
          ConductRestorationStatusView,
          ConductRestorationStatusViewBuilder
        > {
  @BuiltValueField(wireName: r'appeal_id')
  String get appealId;

  @BuiltValueField(wireName: r'decision')
  ConductRestorationDecisionView? get decision;

  @BuiltValueField(wireName: r'restoration')
  ConductRestorationRecordedView? get restoration;

  @BuiltValueField(wireName: r'restoration_pending')
  bool get restorationPending;

  ConductRestorationStatusView._();

  factory ConductRestorationStatusView([
    void updates(ConductRestorationStatusViewBuilder b),
  ]) = _$ConductRestorationStatusView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductRestorationStatusViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductRestorationStatusView> get serializer =>
      _$ConductRestorationStatusViewSerializer();
}

class _$ConductRestorationStatusViewSerializer
    implements PrimitiveSerializer<ConductRestorationStatusView> {
  @override
  final Iterable<Type> types = const [
    ConductRestorationStatusView,
    _$ConductRestorationStatusView,
  ];

  @override
  final String wireName = r'ConductRestorationStatusView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductRestorationStatusView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'appeal_id';
    yield serializers.serialize(
      object.appealId,
      specifiedType: const FullType(String),
    );
    yield r'decision';
    yield object.decision == null
        ? null
        : serializers.serialize(
            object.decision,
            specifiedType: const FullType.nullable(
              ConductRestorationDecisionView,
            ),
          );
    yield r'restoration';
    yield object.restoration == null
        ? null
        : serializers.serialize(
            object.restoration,
            specifiedType: const FullType.nullable(
              ConductRestorationRecordedView,
            ),
          );
    yield r'restoration_pending';
    yield serializers.serialize(
      object.restorationPending,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductRestorationStatusView object, {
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
    required ConductRestorationStatusViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'appeal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.appealId = valueDes;
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      ConductRestorationDecisionView,
                    ),
                  )
                  as ConductRestorationDecisionView?;
          if (valueDes == null) continue;
          result.decision.replace(valueDes);
          break;
        case r'restoration':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      ConductRestorationRecordedView,
                    ),
                  )
                  as ConductRestorationRecordedView?;
          if (valueDes == null) continue;
          result.restoration.replace(valueDes);
          break;
        case r'restoration_pending':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.restorationPending = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductRestorationStatusView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductRestorationStatusViewBuilder();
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
